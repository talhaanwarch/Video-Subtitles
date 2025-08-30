from pathlib import Path
from core.renderer.soft import _add_subtitles_soft
from core.renderer.burn import _add_subtitles_burn
async def _create_final_video(video_output_format: str, video_path: Path, srt_path: Path, 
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
    
    return final_video_path