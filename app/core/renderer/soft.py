import shlex
from core.utils import _run_cmd
from core.utils import logger
from core.utils.check_gpu_availability import check_gpu_availability

def _add_subtitles_soft( input_video: str, srt_file: str, 
                           output_path: str, language: str = "eng") -> str:
    """
    Embed soft subtitles into video file.
    Automatically uses GPU acceleration if available, otherwise falls back to CPU.
    
    Args:
        input_video: Path to input video file
        srt_file: Path to SRT subtitle file
        output_path: Path for output video file
        language: Language code for subtitle track (default "eng")
    
    Returns:
        Path to the output video file
    """
    # Check for GPU availability and build FFmpeg command accordingly
    gpu_available = check_gpu_availability()
    
    if gpu_available:
        logger.info("GPU detected - using hardware acceleration for soft subtitle embedding")
        # Use GPU acceleration - copy video with hardware decoding/encoding if needed
        # For soft subtitles, we mainly copy streams but use GPU for any processing
        cmd = (
            f"ffmpeg -y -hwaccel cuda -i {shlex.quote(input_video)} -i {shlex.quote(srt_file)} "
            f"-c:v copy -c:a copy -c:s mov_text -metadata:s:s:0 language={shlex.quote(language)} "
            f"{shlex.quote(output_path)}"
        )
    else:
        logger.info("No GPU detected - using CPU for soft subtitle embedding")
        # Fallback to CPU processing
        cmd = (
            f"ffmpeg -y -i {shlex.quote(input_video)} -i {shlex.quote(srt_file)} "
            f"-c copy -c:s mov_text -metadata:s:s:0 language={shlex.quote(language)} "
            f"{shlex.quote(output_path)}"
        )
    
    _run_cmd(cmd)
    return output_path