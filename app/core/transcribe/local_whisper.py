from faster_whisper import WhisperModel
from pathlib import Path
from typing import Dict, Any, List
from models import ProcessingConfig
from core.utils import logger



def transcribe_with_local_whisper( audio_path: str, config: ProcessingConfig) -> Dict[str, Any]:
    """Your existing transcription function"""
    model_name = config.asr.whisper_model or "large-v3"
    language = config.video.input_language or None
    model = WhisperModel(model_name, device="auto", compute_type="float16")
    logger.info(f"language local whisper {language}")
    segments_iter, info = model.transcribe(
        audio_path,
        language=language,
        beam_size=5,
        word_timestamps=True,
    )

    segments: List[Dict[str, Any]] = []
    for seg in segments_iter:
        segments.append({
            "start": float(seg.start or 0.0),
            "end": float(seg.end or (seg.start or 0.0)),
            "text": (seg.text or "").strip(),
        })

    language = getattr(info, "language", None)
    return {"language": language, "segments": segments}