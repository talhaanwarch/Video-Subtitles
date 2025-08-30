import requests
from pathlib import Path
async def _download_video( video_url: str, work_dir: Path) -> Path:
    """Download video from URL"""
    video_path = work_dir / "input_video.mp4"
    
    response = requests.get(video_url, stream=True)
    response.raise_for_status()
    
    with open(video_path, 'wb') as f:
        for chunk in response.iter_content(chunk_size=8192):
            f.write(chunk)
    
    return video_path
