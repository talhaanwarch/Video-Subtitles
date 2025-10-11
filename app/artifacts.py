"""
Artifact Service: Calls Node.js backend to upload artifacts to Supabase Storage.
"""
import os
import asyncio
import httpx
import aiofiles
from pathlib import Path
from models import ArtifactType
from core.utils.logger import logger

class ArtifactService:
    
    def __init__(self):
        self.node_api_url = os.getenv('NODE_API_URL', 'http://localhost:4000')
        self.internal_api_key = os.getenv('INTERNAL_API_KEY')
        self.internal_api_key = os.getenv('INTERNAL_API_KEY')
    
    async def upload_artifact(self, file_path: Path, video_id: str,
                             artifact_type: ArtifactType, execution_time_minutes: float = 0.0) -> None:
        """Upload artifact to Node.js backend using async httpx client"""
        if not file_path.exists():
            raise Exception(f"File not found: {file_path}")

        # Retry configuration
        max_retries = 3
        retry_delay = 1.0

        for attempt in range(max_retries):
            try:
                # Use async file reading to avoid blocking the event loop
                async with aiofiles.open(file_path, 'rb') as file:
                    file_content = await file.read()
                    files = {'file': (file_path.name, file_content, self._get_content_type(artifact_type))}
                    data = {
                        'video_id': video_id,
                        'artifact_type': artifact_type.value,
                        'execution_time_minutes': str(execution_time_minutes)
                    }

                    headers = {'X-Internal-API-Key': self.internal_api_key}

                    # Use httpx async client with proper timeout and limits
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
                            if attempt < max_retries - 1:
                                logger.warning(f"{error_msg} - Retrying ({attempt + 1}/{max_retries})")
                                await asyncio.sleep(retry_delay * (2 ** attempt))  # Exponential backoff
                                continue
                            else:
                                raise Exception(error_msg)

                        result = response.json()
                        logger.info(f"Uploaded {artifact_type.value} for video {video_id}: {result.get('url')}")
                        return  # Success, exit the retry loop

            except (httpx.TimeoutException, httpx.ConnectError) as e:
                if attempt < max_retries - 1:
                    logger.warning(f"Network error uploading artifact {artifact_type.value}: {e} - Retrying ({attempt + 1}/{max_retries})")
                    await asyncio.sleep(retry_delay * (2 ** attempt))
                    continue
                else:
                    logger.error(f"Network error uploading artifact {artifact_type.value} after {max_retries} attempts: {e}")
                    raise
            except Exception as e:
                logger.error(f"Error uploading artifact {artifact_type.value}: {e}",exc_info=True)
                raise
    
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