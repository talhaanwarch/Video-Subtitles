"""Audio extraction module for video processing.

This module provides functionality to extract audio from video files using FFmpeg.
The extracted audio is optimized for speech recognition and transcription tasks.
"""

import shlex
from pathlib import Path
from core.utils import _run_cmd

def _extract_audio_ffmpeg(input_video_path: str, output_audio_path: str, 
                            sample_rate_hz: int = 16000, mono: bool = True) -> str:
    """Extract audio from video file using FFmpeg.
    
    Uses FFmpeg to extract audio from a video file and convert it to the specified
    format and sample rate. Supports mono and stereo output configurations.
    
    Args:
        input_video_path (str): Path to the input video file.
        output_audio_path (str): Path where the extracted audio will be saved.
        sample_rate_hz (int): Target sample rate in Hz. Defaults to 16000.
        mono (bool): Whether to convert audio to mono (single channel).
            If False, preserves original channels. Defaults to True.
    
    Returns:
        str: Path to the extracted audio file (same as output_audio_path).
    
    Raises:
        Exception: If FFmpeg command fails or video file is not found.
    
    Example:
        >>> audio_path = _extract_audio_ffmpeg(
        ...     "video.mp4", 
        ...     "audio.wav", 
        ...     sample_rate_hz=44100, 
        ...     mono=False
        ... )
    """
    channels_arg = "-ac 1" if mono else ""
    cmd = (
        f"ffmpeg -y -i {shlex.quote(input_video_path)} -vn -acodec pcm_s16le "
        f"-ar {sample_rate_hz} {channels_arg} {shlex.quote(output_audio_path)}"
    )
    _run_cmd(cmd)
    return output_audio_path

async def extract_audio(video_path: Path, work_dir: Path) -> Path:
    """Extract audio from video file for further processing.
    
    Asynchronously extracts audio from the given video file and saves it
    to the working directory. Uses FFmpeg for high-quality audio extraction
    with optimized settings for speech recognition.
    
    Args:
        video_path (Path): Path to the input video file.
        work_dir (Path): Working directory where the audio file will be saved.
    
    Returns:
        Path: Path to the extracted audio file (audio.wav in work_dir).
    
    Raises:
        Exception: If audio extraction fails or video file is inaccessible.
    
    Example:
        >>> import asyncio
        >>> from pathlib import Path
        >>> 
        >>> async def main():
        ...     audio_path = await extract_audio(
        ...         Path("input_video.mp4"),
        ...         Path("/tmp/work")
        ...     )
        ...     print(f"Audio extracted to: {audio_path}")
        >>> 
        >>> asyncio.run(main())
    """
    audio_path = work_dir / "audio.wav"
    
    # Using your existing extract_audio function
    _extract_audio_ffmpeg(str(video_path), str(audio_path))
    
    return audio_path
    