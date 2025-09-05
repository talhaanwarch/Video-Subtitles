"""Main video rendering module with subtitle integration.

This module provides the primary interface for creating final videos with
either soft or burned-in subtitles based on user configuration.
"""

from pathlib import Path
from core.renderer.soft import _add_subtitles_soft
from core.renderer.burn import _add_subtitles_burn
from models import ProcessingConfig
async def create_final_video(video_output_format: str, video_path: Path, srt_path: Path, 
                                work_dir: Path, config: ProcessingConfig = None) -> Path:
    """Create final video with subtitles using your existing function"""
    final_video_path = work_dir / "final_video.mp4"
    
    # Extract font and language settings from configuration
    font_name = None  # no default; let validator pick based on language
    target_language = "english"  # default
    font_size = 30  # default
    box_opacity = 0.8  # default
    
    if config: 
        # Get subtitle settings
        if config.subtitles:
            font_size = config.subtitles.font_size or font_size
            box_opacity = config.subtitles.box_opacity or box_opacity
            # Do not set font_name here; we'll decide based on translator below
        
        # Prefer subtitles font if provided
        if config.subtitles and config.subtitles.font_name and config.subtitles.font_name.strip():
            font_name = config.subtitles.font_name
        
        # Get target language from translator config if translation is enabled
        if (config.llm and config.llm.translator and 
            config.llm.translator.enabled and config.llm.translator.target_language):
            target_language = config.llm.translator.target_language
            # If no subtitles font provided, do not set a specific font here.
            # Passing None allows the validator to auto-select the best font for the language
    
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
            str(final_video_path),
            box_opacity=box_opacity,
            font_name=font_name,
            font_size=font_size,
            target_language=target_language
        )
    print(f"Final video size: {get_final_video_size_mb(final_video_path)} MB")
    return final_video_path

def get_final_video_size_mb(final_video_path: Path) -> float:
    """Calculate the size of the final video in megabytes"""
    size_in_bytes = final_video_path.stat().st_size
    size_in_mb = size_in_bytes / (1024 * 1024)  # Convert bytes to MB
    return round(size_in_mb, 2)
