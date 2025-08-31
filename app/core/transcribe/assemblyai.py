from models import ProcessingConfig
from typing import Dict, Any


def transcribe_with_assemblyai(audio_path: str, config: ProcessingConfig) -> Dict[str, Any]:
    raise NotImplementedError("AssemblyAI transcription is not implemented")