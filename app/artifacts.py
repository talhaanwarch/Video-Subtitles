"""
Artifact Service: Calls Node.js backend to upload artifacts to Supabase Storage.
"""
import os
import requests
from pathlib import Path
from models import ArtifactType

class ArtifactService:
    """Service for uploading processing artifacts to remote storage.
    
    Handles the upload of various file artifacts generated during video processing
    (audio files, subtitles, final videos) to the Node.js backend, which manages
    storage in Supabase.
    
    Attributes:
        node_api_url: Base URL of the Node.js API server for artifact uploads
    """
    
    def __init__(self):
        """Initialize the ArtifactService with Node.js API configuration.
        
        Retrieves the Node.js API URL from environment variables with a default fallback.
        
        Example:
            >>> artifact_service = ArtifactService()
            >>> print(artifact_service.node_api_url)
            'http://localhost:4000'
        """
        self.node_api_url = os.getenv('NODE_API_URL', 'http://localhost:4000')
    
    async def upload_artifact(self, file_path: Path, video_id: str, 
                            artifact_type: ArtifactType) -> None:
        """Upload a processing artifact to remote storage via Node.js backend.
        
        Uploads files generated during video processing (audio, subtitles, videos)
        to the backend storage system with appropriate metadata and content types.
        
        Args:
            file_path: Path to the file to be uploaded.
            video_id: Unique identifier for the associated video.
            artifact_type: Type of artifact being uploaded (audio, subtitles, etc.).
            
        Raises:
            Exception: If file doesn't exist, upload fails, or API returns an error.
            
        Example:
            >>> await artifact_service.upload_artifact(
            ...     Path("/tmp/audio.wav"), "video_123", ArtifactType.AUDIO
            ... )
        """
        try:
            if not file_path.exists():
                raise Exception(f"File not found: {file_path}")
            
            with open(file_path, 'rb') as file:
                files = {'file': (file_path.name, file, self._get_content_type(artifact_type))}
                data = {
                    'video_id': video_id,
                    'artifact_type': artifact_type.value
                }
                
                response = requests.post(
                    f"{self.node_api_url}/api/callback/upload-artifact",
                    files=files,
                    data=data,
                    timeout=300  # 5 minutes for large files
                )
                
                if response.status_code != 200:
                    raise Exception(f"Upload failed: File {file_path.name} \n Artifact type {artifact_type.value} \n {response.text}")
                
                result = response.json()
                print(f"Uploaded {artifact_type.value} for video {video_id}: {result.get('url')}")
                
        except Exception as e:
            print(f"Error uploading artifact {artifact_type.value}: {e}")
            raise
    
    def _get_content_type(self, artifact_type: ArtifactType) -> str:
        """Determine the appropriate MIME content type for an artifact.
        
        Maps artifact types to their corresponding MIME types for proper
        HTTP content type headers during file uploads.
        
        Args:
            artifact_type: The type of artifact to get content type for.
            
        Returns:
            str: MIME content type string (e.g., 'audio/wav', 'video/mp4').
            
        Example:
            >>> service._get_content_type(ArtifactType.AUDIO)
            'audio/wav'
            >>> service._get_content_type(ArtifactType.FINAL_VIDEO)
            'video/mp4'
        """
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