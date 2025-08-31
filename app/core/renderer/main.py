from pathlib import Path
from core.renderer.soft import _add_subtitles_soft
from core.renderer.burn import _add_subtitles_burn
async def create_final_video(video_output_format: str, video_path: Path, srt_path: Path, 
                                work_dir: Path) -> Path:
    """Create final video with subtitles using your existing function"""
    final_video_path = work_dir / "final_video.mp4"
    
    if video_output_format == "soft":
        _add_subtitles_soft(
        str(video_path), 
        str(srt_path), 
        str(final_video_path)
    )
    elif video_output_format == "burn":
        _add_subtitles_burn(
            str(video_path), 
            str(srt_path), 
            str(final_video_path)
        )
    print(f"Final video size: {get_final_video_size_mb(final_video_path)} MB")
    return final_video_path

def get_final_video_size_mb(final_video_path: Path) -> float:
    """Calculate the size of the final video in megabytes"""
    size_in_bytes = final_video_path.stat().st_size
    size_in_mb = size_in_bytes / (1024 * 1024)  # Convert bytes to MB
    return round(size_in_mb, 2)
