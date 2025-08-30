from faster_whisper import WhisperModel
from pathlib import Path
from typing import Dict, Any, List

async def _generate_subtitles(audio_path: Path) -> Dict[str, Any]:
    """Generate subtitles using your existing transcription function"""
    return _transcribe_with_local_whisper(str(audio_path))

def _transcribe_with_local_whisper( audio_path: str) -> Dict[str, Any]:
    """Your existing transcription function"""
    model_name = "large-v3"
    language = "en"
    model = WhisperModel(model_name, device="auto", compute_type="float16")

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