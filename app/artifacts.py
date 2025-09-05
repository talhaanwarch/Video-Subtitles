"""
Artifact Service: Calls Node.js backend to upload artifacts to Supabase Storage.
"""
import os
import time
import requests
from pathlib import Path
from models import ArtifactType

class ArtifactService:
    
    def __init__(self):
        self.node_api_url = os.getenv('NODE_API_URL', 'http://localhost:4000')
    
    async def upload_artifact(self, file_path: Path, video_id: str, 
                            artifact_type: ArtifactType) -> None:
        """Upload artifact to Node.js backend"""
        try:
            if not file_path.exists():
                raise Exception(f"File not found: {file_path}")
            
            # INSTRUMENTATION: Track file size and timing
            file_size = file_path.stat().st_size
            print(f"[ARTIFACT-TIMING] Uploading {artifact_type.value}: {file_path.name} ({file_size} bytes)")
            
            upload_start = time.time()
            
            with open(file_path, 'rb') as file:
                files = {'file': (file_path.name, file, self._get_content_type(artifact_type))}
                data = {
                    'video_id': video_id,
                    'artifact_type': artifact_type.value
                }
                
                print(f"[ARTIFACT-TIMING] Starting HTTP POST request to Node.js backend...")
                http_start = time.time()
                
                response = requests.post(
                    f"{self.node_api_url}/api/callback/upload-artifact",
                    files=files,
                    data=data,
                    timeout=300  # 5 minutes for large files
                )
                
                http_end = time.time()
                http_duration = http_end - http_start
                
                print(f"[ARTIFACT-TIMING] HTTP POST completed in {http_duration:.2f}s (SYNCHRONOUS BLOCKING)")
                
                if response.status_code != 200:
                    raise Exception(f"Upload failed: File {file_path.name} \n Artifact type {artifact_type.value} \n {response.text}")
                
                result = response.json()
                upload_end = time.time()
                total_duration = upload_end - upload_start
                
                print(f"[ARTIFACT-TIMING] Total upload time: {total_duration:.2f}s")
                print(f"[ARTIFACT-TIMING] Upload rate: {file_size / total_duration / 1024 / 1024:.2f} MB/s")
                print(f"[ARTIFACT-TIMING] *** THIS BLOCKED THE NEXT PROCESSING STEP FOR {total_duration:.2f}s ***")
                print(f"Uploaded {artifact_type.value} for video {video_id}: {result.get('url')}")
                
        except Exception as e:
            upload_end = time.time()
            total_duration = upload_end - upload_start if 'upload_start' in locals() else 0
            print(f"[ARTIFACT-TIMING] Upload failed after {total_duration:.2f}s")
            print(f"Error uploading artifact {artifact_type.value}: {e}")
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