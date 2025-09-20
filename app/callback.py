"""
Callback Service: Calls Node.js backend to update processing progress.
"""
import os
import requests
from models import CallbackData
from core.utils import logger

class CallbackService:
    
    def __init__(self):
        self.node_api_url = os.getenv('NODE_API_URL', 'http://localhost:4000')
        self.internal_api_key = os.getenv('INTERNAL_API_KEY')
    
    async def update_progress(self, video_id: str, step: str, progress: int) -> None:
        """Update processing progress via callback"""
        try:
            callback_data = CallbackData(
                video_id=video_id,
                step=step,
                progress=progress
            )
            
            headers = {'X-Internal-API-Key': self.internal_api_key}
            response = requests.post(
                f"{self.node_api_url}/api/callback/progress",
                json=callback_data.dict(),
                headers=headers,
                timeout=10
            )
            
            if response.status_code != 200:
                logger.error(f"Failed to update progress: {response.status_code} - {response.text}")
            else:
                logger.info(f"Updated progress for {video_id}: {progress}% - {step}")
                
        except Exception as e:
            logger.error(f"Error updating progress: {e}")
    
    async def update_error(self, video_id: str, error_message: str) -> None:
        """Update with error via callback"""
        try:
            callback_data = CallbackData(
                video_id=video_id,
                step="Error occurred",
                progress=0,
                error_message=error_message
            )
            
            headers = {'X-Internal-API-Key': self.internal_api_key}
            response = requests.post(
                f"{self.node_api_url}/api/callback/progress",
                json=callback_data.dict(),
                headers=headers,
                timeout=10
            )
            
            if response.status_code != 200:
                logger.error(f"Failed to update error: {response.status_code} - {response.text}")
            else:
                logger.warning(f"Updated error for {video_id}: {error_message}")
                
        except Exception as e:
            logger.error(f"Error updating error: {e}")
    
    async def update_video_duration(self, video_id: str, duration: int) -> None:
        """Update video duration in Video table"""
        try:
            url = f"{self.node_api_url}/api/video/{video_id}/duration"
            
            headers = {'X-Internal-API-Key': self.internal_api_key}
            response = requests.patch(
                url,
                json={"duration": duration},
                headers=headers,
                timeout=10
            )
            
            if response.status_code != 200:
                raise Exception(f"Failed to update video duration: {response.status_code} - {response.text}")
            else:
                logger.info(f"Updated video duration for {video_id}: {duration} seconds")
                
        except Exception as e:
            logger.error(f"Error updating video duration: {e}")
            raise