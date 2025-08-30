from faster_whisper import WhisperModel
from pathlib import Path
from typing import Dict, Any, List
from core.subtitles.utils import save_subtitles, write_json

async def generate_subtitles(audio_path: Path, work_dir: Path) -> Dict[str, Any]:
    """Generate subtitles using your existing transcription function"""
    subtitles_data = _transcribe_with_local_whisper(str(audio_path))
    json_path, srt_path = await save_subtitles(
                subtitles_data, work_dir
            )
    
    return json_path, srt_path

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