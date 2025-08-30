import shlex
from pathlib import Path
from core.utils import _run_cmd

def _extract_audio_ffmpeg(input_video_path: str, output_audio_path: str, 
                            sample_rate_hz: int = 16000, mono: bool = True) -> str:
    """Your existing audio extraction function"""
    channels_arg = "-ac 1" if mono else ""
    cmd = (
        f"ffmpeg -y -i {shlex.quote(input_video_path)} -vn -acodec pcm_s16le "
        f"-ar {sample_rate_hz} {channels_arg} {shlex.quote(output_audio_path)}"
    )
    _run_cmd(cmd)
    return output_audio_path

async def _extract_audio( video_path: Path, work_dir: Path) -> Path:
    """Extract audio from video using your existing function"""
    audio_path = work_dir / "audio.wav"
    
    # Using your existing extract_audio function
    _extract_audio_ffmpeg(str(video_path), str(audio_path))
    
    return audio_path
    