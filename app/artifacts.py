"""
Artifact Service: Calls Node.js backend to upload artifacts to Supabase Storage.
Supports both regular and chunked uploads for large files.
"""
import os
import asyncio
import httpx
import aiofiles
from pathlib import Path
from models import ArtifactType
from core.utils.logger import logger

# Chunk size: 10MB per chunk (matches backend)
CHUNK_SIZE = 10 * 1024 * 1024  # 10MB
# Use chunked upload for files >= 100MB
CHUNKED_UPLOAD_THRESHOLD = 100 * 1024 * 1024  # 100MB
# Concurrent chunks to upload at once
CONCURRENT_CHUNKS = 3
# Retry configuration
MAX_RETRIES = 3
RETRY_DELAY = 1.0

class ArtifactService:
    
    def __init__(self):
        self.node_api_url = os.getenv('NODE_API_URL', 'http://localhost:4000')
        self.internal_api_key = os.getenv('INTERNAL_API_KEY')
        if not self.internal_api_key:
            raise ValueError("INTERNAL_API_KEY environment variable is required")
    
    async def upload_artifact(self, file_path: Path, video_id: str,
                             artifact_type: ArtifactType, execution_time_minutes: float = 0.0) -> None:
        """Upload artifact to Node.js backend. Automatically uses chunked upload for large files."""
        if not file_path.exists():
            raise Exception(f"File not found: {file_path}")

        file_size = file_path.stat().st_size
        
        # Use chunked upload for large files
        if file_size >= CHUNKED_UPLOAD_THRESHOLD:
            logger.info(f"File size {file_size / (1024*1024):.2f}MB >= {CHUNKED_UPLOAD_THRESHOLD / (1024*1024)}MB threshold, using chunked upload")
            await self._upload_artifact_chunked(file_path, video_id, artifact_type, execution_time_minutes)
        else:
            await self._upload_artifact_regular(file_path, video_id, artifact_type, execution_time_minutes)

    async def _upload_artifact_regular(self, file_path: Path, video_id: str,
                                      artifact_type: ArtifactType, execution_time_minutes: float = 0.0) -> None:
        """Upload artifact using regular single-request upload"""
        for attempt in range(MAX_RETRIES):
            try:
                async with aiofiles.open(file_path, 'rb') as file:
                    file_content = await file.read()
                    files = {'file': (file_path.name, file_content, self._get_content_type(artifact_type))}
                    data = {
                        'video_id': video_id,
                        'artifact_type': artifact_type.value,
                        'execution_time_minutes': str(execution_time_minutes)
                    }

                    headers = {'X-Internal-API-Key': self.internal_api_key}

                    timeout = httpx.Timeout(300.0, connect=60.0)
                    async with httpx.AsyncClient(timeout=timeout) as client:
                        response = await client.post(
                            f"{self.node_api_url}/api/callback/upload-artifact",
                            files=files,
                            data=data,
                            headers=headers
                        )

                        if response.status_code != 200:
                            error_msg = f"Upload failed: File {file_path.name} \n Artifact type {artifact_type.value} \n {response.text}"
                            if attempt < MAX_RETRIES - 1:
                                logger.warning(f"{error_msg} - Retrying ({attempt + 1}/{MAX_RETRIES})")
                                await asyncio.sleep(RETRY_DELAY * (2 ** attempt))
                                continue
                            else:
                                raise Exception(error_msg)

                        result = response.json()
                        logger.info(f"Uploaded {artifact_type.value} for video {video_id}: {result.get('s3_key', 'N/A')}")
                        return

            except (httpx.TimeoutException, httpx.ConnectError) as e:
                if attempt < MAX_RETRIES - 1:
                    logger.warning(f"Network error uploading artifact {artifact_type.value}: {e} - Retrying ({attempt + 1}/{MAX_RETRIES})")
                    await asyncio.sleep(RETRY_DELAY * (2 ** attempt))
                    continue
                else:
                    logger.error(f"Network error uploading artifact {artifact_type.value} after {MAX_RETRIES} attempts: {e}")
                    raise
            except Exception as e:
                logger.error(f"Error uploading artifact {artifact_type.value}: {e}", exc_info=True)
                raise

    async def _upload_artifact_chunked(self, file_path: Path, video_id: str,
                                      artifact_type: ArtifactType, execution_time_minutes: float = 0.0) -> None:
        """Upload artifact using chunked upload for large files"""
        file_size = file_path.stat().st_size
        mime_type = self._get_content_type(artifact_type)
        upload_id = None

        try:
            # Step 1: Initialize chunked upload
            init_response = await self._initiate_chunked_upload(
                video_id, artifact_type, file_size, mime_type, execution_time_minutes
            )
            upload_id = init_response['upload_id']
            chunk_size = init_response['chunk_size']
            total_chunks = init_response['total_chunks']

            logger.info(f"Initialized chunked upload: {upload_id}, {total_chunks} chunks of {chunk_size / (1024*1024):.2f}MB each")

            # Step 2: Upload chunks
            await self._upload_chunks(file_path, upload_id, chunk_size, total_chunks)

            # Step 3: Finalize upload
            result = await self._finalize_chunked_upload(upload_id)
            logger.info(f"Uploaded {artifact_type.value} for video {video_id} (chunked): {result.get('s3_key', 'N/A')}")

        except Exception as e:
            logger.error(f"Error in chunked upload: {e}", exc_info=True)
            # Try to abort on error
            if upload_id:
                try:
                    await self._abort_chunked_upload(upload_id)
                except Exception as abort_error:
                    logger.error(f"Failed to abort upload {upload_id}: {abort_error}")
            raise

    async def _initiate_chunked_upload(self, video_id: str, artifact_type: ArtifactType,
                                      file_size: int, mime_type: str, execution_time_minutes: float) -> dict:
        """Initialize chunked upload session"""
        headers = {'X-Internal-API-Key': self.internal_api_key}
        data = {
            'video_id': video_id,
            'artifact_type': artifact_type.value,
            'file_size': file_size,
            'mime_type': mime_type,
            'execution_time_minutes': str(execution_time_minutes) if execution_time_minutes else None
        }

        timeout = httpx.Timeout(60.0, connect=30.0)
        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.post(
                f"{self.node_api_url}/api/callback/upload-artifact/chunked/init",
                json=data,
                headers=headers
            )

            if response.status_code != 201:
                raise Exception(f"Failed to initialize chunked upload: {response.text}")

            return response.json()

    async def _upload_chunks(self, file_path: Path, upload_id: str, chunk_size: int, total_chunks: int) -> None:
        """Upload file chunks"""
        headers = {'X-Internal-API-Key': self.internal_api_key}
        timeout = httpx.Timeout(300.0, connect=60.0)

        async with httpx.AsyncClient(timeout=timeout) as client:
            async with aiofiles.open(file_path, 'rb') as file:
                uploaded_chunks = 0

                # Upload chunks in batches
                for batch_start in range(0, total_chunks, CONCURRENT_CHUNKS):
                    batch_end = min(batch_start + CONCURRENT_CHUNKS, total_chunks)
                    batch_tasks = []

                    for chunk_index in range(batch_start, batch_end):
                        # Read chunk
                        offset = chunk_index * chunk_size
                        await file.seek(offset)
                        chunk_data = await file.read(chunk_size)

                        # Create upload task
                        task = self._upload_single_chunk(
                            client, upload_id, chunk_index, chunk_data, headers
                        )
                        batch_tasks.append(task)

                    # Upload batch in parallel
                    results = await asyncio.gather(*batch_tasks, return_exceptions=True)
                    
                    # Check for errors
                    for i, result in enumerate(results):
                        chunk_index = batch_start + i
                        if isinstance(result, Exception):
                            raise Exception(f"Failed to upload chunk {chunk_index}: {result}")
                        uploaded_chunks += 1
                        if uploaded_chunks % 10 == 0 or uploaded_chunks == total_chunks:
                            logger.info(f"Uploaded {uploaded_chunks}/{total_chunks} chunks")

    async def _upload_single_chunk(self, client: httpx.AsyncClient, upload_id: str,
                                   chunk_index: int, chunk_data: bytes, headers: dict) -> dict:
        """Upload a single chunk with retry logic"""
        for attempt in range(MAX_RETRIES):
            try:
                files = {'chunk': (f'chunk_{chunk_index}', chunk_data, 'application/octet-stream')}
                data = {'chunkIndex': str(chunk_index)}

                response = await client.post(
                    f"{self.node_api_url}/api/callback/upload-artifact/chunked/{upload_id}/chunk",
                    files=files,
                    data=data,
                    headers=headers
                )

                if response.status_code != 200:
                    error_msg = f"Chunk {chunk_index} upload failed: {response.text}"
                    if attempt < MAX_RETRIES - 1:
                        await asyncio.sleep(RETRY_DELAY * (2 ** attempt))
                        continue
                    else:
                        raise Exception(error_msg)

                return response.json()

            except (httpx.TimeoutException, httpx.ConnectError) as e:
                if attempt < MAX_RETRIES - 1:
                    await asyncio.sleep(RETRY_DELAY * (2 ** attempt))
                    continue
                else:
                    raise Exception(f"Network error uploading chunk {chunk_index}: {e}")

    async def _finalize_chunked_upload(self, upload_id: str) -> dict:
        """Finalize chunked upload"""
        headers = {'X-Internal-API-Key': self.internal_api_key}
        timeout = httpx.Timeout(60.0, connect=30.0)

        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.post(
                f"{self.node_api_url}/api/callback/upload-artifact/chunked/{upload_id}/finalize",
                headers=headers
            )

            if response.status_code != 200:
                raise Exception(f"Failed to finalize chunked upload: {response.text}")

            return response.json()

    async def _abort_chunked_upload(self, upload_id: str) -> None:
        """Abort chunked upload (cleanup)"""
        headers = {'X-Internal-API-Key': self.internal_api_key}
        timeout = httpx.Timeout(30.0, connect=10.0)

        try:
            async with httpx.AsyncClient(timeout=timeout) as client:
                await client.post(
                    f"{self.node_api_url}/api/callback/upload-artifact/chunked/{upload_id}/abort",
                    headers=headers
                )
        except Exception as e:
            logger.warning(f"Failed to abort upload {upload_id}: {e}")
    
    def _get_content_type(self, artifact_type: ArtifactType) -> str:
        """Get appropriate content type for artifact"""
        content_types = {
            ArtifactType.AUDIO: 'audio/wav',
            ArtifactType.VOCALS: 'audio/wav',   

            ArtifactType.SUBTITLES_SRT: 'text/plain',
            ArtifactType.SUBTITLES_SRT_ENHANCED: 'text/plain',
            ArtifactType.SUBTITLES_SRT_TRANSLATED: 'text/plain',

            ArtifactType.SUBTITLES_JSON: 'application/json',
            ArtifactType.SUBTITLES_JSON_ENHANCED: 'application/json',
            ArtifactType.SUBTITLES_JSON_TRANSLATED: 'application/json',
            
            ArtifactType.FINAL_VIDEO: 'video/mp4',
            ArtifactType.SUBTITLES_SUMMARY: 'text/plain'
        }
        return content_types.get(artifact_type, 'application/octet-stream')