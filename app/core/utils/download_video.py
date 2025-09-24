import httpx
from pathlib import Path
import aiofiles
async def download_video( video_url: str, work_dir: Path) -> Path:
    """Download video from URL"""
    video_path = work_dir / "input_video.mp4"

    # Use httpx.AsyncClient for async HTTP requests
    async with httpx.AsyncClient(timeout=httpx.Timeout(30.0, connect=10.0)) as client:
        try:
            async with client.stream("GET", video_url) as response:
                response.raise_for_status()

                async with aiofiles.open(video_path, 'wb') as f:
                    async for chunk in response.aiter_bytes(chunk_size=8192):
                        if chunk:
                            await f.write(chunk)
        except httpx.TimeoutException as e:
            raise RuntimeError(f"Video download timeout for {video_url}: {e}")
        except httpx.ConnectError as e:
            raise RuntimeError(f"Connection failed for {video_url}: {e}")
        except httpx.HTTPStatusError as e:
            raise RuntimeError(f"HTTP error {e.response.status_code} for {video_url}: {e}")
        except Exception as e:
            raise RuntimeError(f"Video download failed for {video_url}: {e}")

    return video_path
