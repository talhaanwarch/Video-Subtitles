from pathlib import Path
from typing import Dict, Any
from core.transcribe.utils import save_subtitles
from models import  ProcessingConfig

from core.transcribe.local_whisper import transcribe_with_local_whisper
from core.transcribe.groq_whisper import transcribe_with_groq_whisper
from core.transcribe.assemblyai import transcribe_with_assemblyai
from core.transcribe.runpod_whisper import transcribe_with_runpod_whisper
from core.utils.logger import logger

async def generate_subtitles(audio_path: Path, work_dir: Path, config: ProcessingConfig) -> Dict[str, Any]:
    """Generate subtitles using your existing transcription function"""
    # Normalize backend to string value (handle Enum or str)
    backend = getattr(config.asr.backend, 'value', config.asr.backend)
    logger.info(f"Generating subtitles with backend: {backend}")
    if backend == 'local_whisper':
        subtitles_data = await transcribe_with_local_whisper(str(audio_path), config)
    elif backend == 'groq_whisper':
        subtitles_data = await transcribe_with_groq_whisper(str(audio_path), config)
    elif backend == 'assemblyai':
        subtitles_data = await transcribe_with_assemblyai(str(audio_path), config)
    elif backend == 'runpod_whisper':
        subtitles_data = await transcribe_with_runpod_whisper(str(audio_path), config)
    else:
        raise ValueError(f"Unsupported backend: {backend}")

    json_path, srt_path = await save_subtitles(
                subtitles_data, work_dir
            )
    
    return json_path, srt_path,subtitles_data.get("language", None)