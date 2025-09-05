from pathlib import Path
from typing import Dict, Any
from core.transcribe.utils import save_subtitles
from models import ProcessingConfig

from core.transcribe.local_whisper import transcribe_with_local_whisper
from core.transcribe.groq_whisper import transcribe_with_groq_whisper
from core.transcribe.assemblyai import transcribe_with_assemblyai
from core.utils import logger

async def generate_subtitles(audio_path: Path, work_dir: Path, config: ProcessingConfig) -> Dict[str, Any]:
    """Generate subtitles from audio using configured ASR backend.
    
    Transcribes audio to text using the specified automatic speech recognition (ASR)
    backend and saves results in both JSON and SRT formats.
    
    Args:
        audio_path: Path to the audio file to transcribe.
        work_dir: Working directory for saving output files.
        config: Processing configuration containing ASR backend and model settings.
        
    Returns:
        Dict[str, Any]: Tuple containing paths to generated JSON and SRT files.
        
    Raises:
        ValueError: If an unsupported ASR backend is specified in config.
        
    Example:
        >>> audio_path = Path("/tmp/audio.wav")
        >>> work_dir = Path("/tmp/processing")
        >>> config = ProcessingConfig(asr=ASRConfig(backend="local_whisper"))
        >>> json_path, srt_path = await generate_subtitles(audio_path, work_dir, config)
    """
    logger.info(f"Generating subtitles with backend: {config.asr.backend}")
    if config.asr.backend == 'local_whisper':
        subtitles_data = transcribe_with_local_whisper(str(audio_path), config)
    elif config.asr.backend == 'groq_whisper':
        subtitles_data = transcribe_with_groq_whisper(str(audio_path), config)
    elif config.asr.backend == 'assemblyai':
        subtitles_data = transcribe_with_assemblyai(str(audio_path), config)
    else:
        raise ValueError(f"Unsupported backend: {config.asr.backend}")

    json_path, srt_path = await save_subtitles(
                subtitles_data, work_dir
            )
    
    return json_path, srt_path