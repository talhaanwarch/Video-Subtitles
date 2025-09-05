from pathlib import Path
from core.renderer.soft import _add_subtitles_soft
from core.renderer.burn import _add_subtitles_burn
from models import ProcessingConfig
async def create_final_video(video_output_format: str, video_path: Path, srt_path: Path, 
                                work_dir: Path, config: ProcessingConfig = None) -> Path:
    """Create final video with subtitles using your existing function"""
    final_video_path = work_dir / "final_video.mp4"
    
    # Extract font and language settings from configuration
    font_name = "Arial"  # default
    target_language = "english"  # default
    font_size = 30  # default
    box_opacity = 0.8  # default
    
    if config:
        # Get subtitle settings
        if config.subtitles:
            font_name = config.subtitles.font_name or font_name
            font_size = config.subtitles.font_size or font_size
            box_opacity = config.subtitles.box_opacity or box_opacity
        
        # Get target language from translator config if translation is enabled
        if (config.llm and config.llm.translator and 
            config.llm.translator.enabled and config.llm.translator.target_language):
            target_language = config.llm.translator.target_language
            
            # Use translator-specific font if specified
            if config.llm.translator.font_name:
                font_name = config.llm.translator.font_name
        
        # If no font specified in translator but translation is enabled, auto-select
        elif (config.llm and config.llm.translator and 
              config.llm.translator.enabled and config.llm.translator.target_language):
            from core.fonts import get_default_font
            target_language = config.llm.translator.target_language
            font_name = get_default_font(target_language)
    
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
