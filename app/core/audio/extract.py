import shlex
from pathlib import Path
from core.utils import _run_cmd
from core.utils import logger
from core.utils.check_gpu_availability import check_gpu_availability

def _extract_audio_ffmpeg(input_video_path: str, output_audio_path: str, 
                            sample_rate_hz: int = 16000, mono: bool = True) -> str:
    """
    Extract audio from video file using FFmpeg.
    Automatically uses GPU acceleration if available, otherwise falls back to CPU.
    
    Args:
        input_video_path: Path to input video file
        output_audio_path: Path for output audio file
        sample_rate_hz: Sample rate for output audio (default 16000)
        mono: Whether to output mono audio (default True)
    
    Returns:
        Path to the output audio file
    """
    # Check for GPU availability and build FFmpeg command accordingly
    gpu_available = check_gpu_availability()
    
    channels_arg = "-ac 1" if mono else ""
    
    if gpu_available:
        logger.info("GPU detected - using hardware acceleration for audio extraction")
        # Use GPU acceleration for video decoding, but audio processing remains on CPU
        # as audio extraction doesn't benefit significantly from GPU processing
        cmd = (
            f"ffmpeg -y -hwaccel cuda -i {shlex.quote(input_video_path)} -vn -acodec pcm_s16le "
            f"-ar {sample_rate_hz} {channels_arg} {shlex.quote(output_audio_path)}"
        )
    else:
        logger.info("No GPU detected - using CPU for audio extraction")
        # Fallback to CPU processing
        cmd = (
            f"ffmpeg -y -i {shlex.quote(input_video_path)} -vn -acodec pcm_s16le "
            f"-ar {sample_rate_hz} {channels_arg} {shlex.quote(output_audio_path)}"
        )
    
    _run_cmd(cmd)
    return output_audio_path

async def extract_audio( video_path: Path, work_dir: Path) -> Path:
    """Extract audio from video using your existing function"""
    audio_path = work_dir / "audio.wav"
    
    # Using your existing extract_audio function
    _extract_audio_ffmpeg(str(video_path), str(audio_path))
    
    return audio_path
    