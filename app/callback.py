"""
Callback Service: Calls Node.js backend to update processing progress.
"""
import os
import requests
from models import CallbackData

class CallbackService:
    """Service for communicating processing updates to the Node.js backend.
    
    Handles progress updates, error notifications, and metadata updates
    for video processing tasks by making HTTP requests to the Node.js API.
    
    Attributes:
        node_api_url: Base URL of the Node.js API server
    """
    
    def __init__(self):
        """Initialize the CallbackService with Node.js API configuration.
        
        Retrieves the Node.js API URL from environment variables with a default fallback.
        
        Example:
            >>> callback_service = CallbackService()
            >>> print(callback_service.node_api_url)
            'http://localhost:4000'
        """
        self.node_api_url = os.getenv('NODE_API_URL', 'http://localhost:4000')
    
    async def update_progress(self, video_id: str, step: str, progress: int) -> None:
        """Send processing progress updates to the Node.js backend.
        
        Notifies the backend system about the current processing step and percentage
        completion for a specific video processing task.
        
        Args:
            video_id: Unique identifier for the video being processed.
            step: Description of the current processing step.
            progress: Completion percentage (0-100).
            
        Example:
            >>> await callback_service.update_progress(
            ...     "video_123", "Extracting audio", 25
            ... )
        """
        try:
            callback_data = CallbackData(
                video_id=video_id,
                step=step,
                progress=progress
            )
            
            response = requests.post(
                f"{self.node_api_url}/api/callback/progress",
                json=callback_data.dict(),
                timeout=10
            )
            
            if response.status_code != 200:
                print(f"Failed to update progress: {response.text}")
            else:
                print(f"Updated progress for {video_id}: {progress}% - {step}")
                
        except Exception as e:
            print(f"Error updating progress: {e}")
    
    async def update_error(self, video_id: str, error_message: str) -> None:
        """Report processing errors to the Node.js backend.
        
        Sends error information when video processing fails, allowing the
        backend to update the video status and notify users appropriately.
        
        Args:
            video_id: Unique identifier for the video that encountered an error.
            error_message: Detailed description of the error that occurred.
            
        Example:
            >>> await callback_service.update_error(
            ...     "video_123", "Failed to download video: Connection timeout"
            ... )
        """
        try:
            callback_data = CallbackData(
                video_id=video_id,
                step="Error occurred",
                progress=0,
                error_message=error_message
            )
            
            response = requests.post(
                f"{self.node_api_url}/api/callback/progress",
                json=callback_data.dict(),
                timeout=10
            )
            
            if response.status_code != 200:
                print(f"Failed to update error: {response.text}")
            else:
                print(f"Updated error for {video_id}: {error_message}")
                
        except Exception as e:
            print(f"Error updating error: {e}")
    
    async def update_video_duration(self, video_id: str, duration: int) -> None:
        """Update video duration metadata in the database.
        
        Sends the extracted video duration to the Node.js backend to update
        the video record in the database. Used after successful video download
        and metadata extraction.
        
        Args:
            video_id: Unique identifier for the video.
            duration: Video duration in seconds.
            
        Raises:
            Exception: If the API request fails or returns an error status.
            
        Example:
            >>> await callback_service.update_video_duration("video_123", 300)
        """
        try:
            url = f"{self.node_api_url}/api/video/{video_id}/duration"
            
            response = requests.patch(
                url,
                json={"duration": duration},
                timeout=10
            )
            
            if response.status_code != 200:
                raise Exception(f"Failed to update video duration: {response.status_code} - {response.text}")
            else:
                print(f"Updated video duration for {video_id}: {duration} seconds")
                
        except Exception as e:
            print(f"Error updating video duration: {e}")
            raise