import requests
from pathlib import Path
async def download_video(video_url: str, work_dir: Path) -> Path:
    """Download a video file from a URL to local storage.
    
    Downloads a video file from the specified URL and saves it to the working
    directory as 'input_video.mp4'. Uses streaming download to handle large files.
    
    Args:
        video_url: Direct URL to the video file to download.
        work_dir: Directory path where the video will be saved.
        
    Returns:
        Path: Path to the downloaded video file.
        
    Raises:
        requests.HTTPError: If the HTTP request fails or returns an error status.
        IOError: If there are issues writing the file to disk.
        
    Example:
        >>> work_dir = Path("/tmp/processing")
        >>> video_path = await download_video(
        ...     "https://example.com/video.mp4", work_dir
        ... )
        >>> print(video_path)
        /tmp/processing/input_video.mp4
    """
    video_path = work_dir / "input_video.mp4"
    
    response = requests.get(video_url, stream=True)
    response.raise_for_status()
    
    with open(video_path, 'wb') as f:
        for chunk in response.iter_content(chunk_size=8192):
            f.write(chunk)
    
    return video_path
