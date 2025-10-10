"""
Callback Service: Calls Node.js backend to update processing progress.
"""
import os
import asyncio
import httpx
from models import CallbackData
from core.utils.logger import logger

class CallbackService:
    
    def __init__(self):
        self.node_api_url = os.getenv('NODE_API_URL', 'http://localhost:4000')
        self.internal_api_key = os.getenv('INTERNAL_API_KEY')
        self.internal_api_key = os.getenv('INTERNAL_API_KEY')
    
    async def update_progress(self, video_id: str, step: str, progress: int) -> None:
        """Update processing progress via callback using async httpx client"""
        # Retry configuration
        max_retries = 3
        retry_delay = 0.5

        for attempt in range(max_retries):
            try:
                callback_data = CallbackData(
                    video_id=video_id,
                    step=step,
                    progress=progress
                )

                headers = {'X-Internal-API-Key': self.internal_api_key}

                # Use httpx async client with proper timeout
                timeout = httpx.Timeout(10.0, connect=5.0)
                async with httpx.AsyncClient(timeout=timeout) as client:
                    response = await client.post(
                        f"{self.node_api_url}/api/callback/progress",
                        json=callback_data.dict(),
                        headers=headers
                    )

                    if response.status_code != 200:
                        error_msg = f"Failed to update progress: {response.status_code} - {response.text}"
                        if attempt < max_retries - 1:
                            logger.warning(f"{error_msg} - Retrying ({attempt + 1}/{max_retries})")
                            await asyncio.sleep(retry_delay * (2 ** attempt))  # Exponential backoff
                            continue
                        else:
                            logger.error(error_msg)
                            return
                    else:
                        logger.info(f"Updated progress for {video_id}: {progress}% - {step}")
                        return  # Success, exit the retry loop

            except (httpx.TimeoutException, httpx.ConnectError) as e:
                if attempt < max_retries - 1:
                    logger.warning(f"Network error updating progress: {e} - Retrying ({attempt + 1}/{max_retries})")
                    await asyncio.sleep(retry_delay * (2 ** attempt))
                    continue
                else:
                    logger.error(f"Network error updating progress after {max_retries} attempts: {e}")
                    return
            except Exception as e:
                logger.error(f"Error updating progress: {e}")
                return
    
    async def update_error(self, video_id: str, error_message: str) -> None:
        """Update with error via callback using async httpx client"""
        # Retry configuration
        max_retries = 3
        retry_delay = 0.5

        for attempt in range(max_retries):
            try:
                callback_data = CallbackData(
                    video_id=video_id,
                    step="Error occurred",
                    progress=0,
                    error_message=error_message
                )

                headers = {'X-Internal-API-Key': self.internal_api_key}

                # Use httpx async client with proper timeout
                timeout = httpx.Timeout(10.0, connect=5.0)
                async with httpx.AsyncClient(timeout=timeout) as client:
                    response = await client.post(
                        f"{self.node_api_url}/api/callback/progress",
                        json=callback_data.dict(),
                        headers=headers
                    )

                    if response.status_code != 200:
                        error_msg = f"Failed to update error: {response.status_code} - {response.text}"
                        if attempt < max_retries - 1:
                            logger.warning(f"{error_msg} - Retrying ({attempt + 1}/{max_retries})")
                            await asyncio.sleep(retry_delay * (2 ** attempt))  # Exponential backoff
                            continue
                        else:
                            logger.error(error_msg)
                            return
                    else:
                        logger.warning(f"Updated error for {video_id}: {error_message}")
                        return  # Success, exit the retry loop

            except (httpx.TimeoutException, httpx.ConnectError) as e:
                if attempt < max_retries - 1:
                    logger.warning(f"Network error updating error: {e} - Retrying ({attempt + 1}/{max_retries})")
                    await asyncio.sleep(retry_delay * (2 ** attempt))
                    continue
                else:
                    logger.error(f"Network error updating error after {max_retries} attempts: {e}")
                    return
            except Exception as e:
                logger.error(f"Error updating error: {e}")
                return
    
    async def update_video_duration(self, video_id: str, duration: int) -> None:
        """Update video duration in Video table using async httpx client"""
        # Retry configuration
        max_retries = 3
        retry_delay = 0.5

        for attempt in range(max_retries):
            try:
                url = f"{self.node_api_url}/api/video/{video_id}/duration"

                headers = {'X-Internal-API-Key': self.internal_api_key}

                # Use httpx async client with proper timeout
                timeout = httpx.Timeout(10.0, connect=5.0)
                async with httpx.AsyncClient(timeout=timeout) as client:
                    response = await client.patch(
                        url,
                        json={"duration": duration},
                        headers=headers
                    )

                    if response.status_code != 200:
                        error_msg = f"Failed to update video duration: {response.status_code} - {response.text}"
                        if attempt < max_retries - 1:
                            logger.warning(f"{error_msg} - Retrying ({attempt + 1}/{max_retries})")
                            await asyncio.sleep(retry_delay * (2 ** attempt))  # Exponential backoff
                            continue
                        else:
                            raise Exception(error_msg)
                    else:
                        logger.info(f"Updated video duration for {video_id}: {duration} seconds")
                        return  # Success, exit the retry loop

            except (httpx.TimeoutException, httpx.ConnectError) as e:
                if attempt < max_retries - 1:
                    logger.warning(f"Network error updating video duration: {e} - Retrying ({attempt + 1}/{max_retries})")
                    await asyncio.sleep(retry_delay * (2 ** attempt))
                    continue
                else:
                    logger.error(f"Network error updating video duration after {max_retries} attempts: {e}")
                    raise
            except Exception as e:
                logger.error(f"Error updating video duration: {e}")
                raise