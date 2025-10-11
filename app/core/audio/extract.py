import shlex
from pathlib import Path
from core.utils import _run_cmd

def _extract_audio_ffmpeg(input_video_path: str, output_audio_path: str, 
                            sample_rate_hz: int = 16000, mono: bool = True) -> str:
    """Extract audio using FLAC format for reduced file size"""
    channels_arg = "-ac 1" if mono else ""
    cmd = (
        f"ffmpeg -y -i {shlex.quote(input_video_path)} -vn "
        f"-c:a flac -sample_fmt s16 "  # Explicitly set the sample format to 16-bit
        f"-ar {sample_rate_hz} {channels_arg} {shlex.quote(output_audio_path)}"
    )
    _run_cmd(cmd)
    return output_audio_path

async def extract_audio( video_path: Path, work_dir: Path, backend_asr: str) -> Path:
    """Extract audio from video using FLAC format with size validation"""
    audio_path = work_dir / "audio.flac"
    
    # Using FLAC format for smaller file size
    _extract_audio_ffmpeg(str(video_path), str(audio_path))
    
    # Check if audio file size is greater than 25MB
    file_size_mb = audio_path.stat().st_size / (1024 * 1024)
    print(f"Audio file size: {file_size_mb:.1f}MB")
    if file_size_mb > 25 and backend_asr == 'groq_whisper':
        raise ValueError(f"Audio file size ({file_size_mb:.1f}MB) exceeds 25MB limit. Compression may have failed.")
    
    return audio_path
    