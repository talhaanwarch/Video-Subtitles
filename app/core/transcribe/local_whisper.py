import asyncio
from pathlib import Path
from typing import Dict, Any, List
from models import ProcessingConfig
from core.utils.logger import logger

try:
    from faster_whisper import WhisperModel
except Exception as e:
    logger.error(f"Failed to import faster-whisper: {e}")


async def transcribe_with_local_whisper( audio_path: str, config: ProcessingConfig) -> Dict[str, Any]:
    """Your existing transcription function - now runs in thread pool to avoid blocking event loop"""
    def _transcribe_sync():
        """Synchronous transcription logic to run in thread pool"""
        model_name = config.asr.whisper_model or "large-v3"
        language = config.video.input_language or None
        model = WhisperModel(model_name, device="auto", compute_type="float16")
        logger.info(f"language local whisper {language}")
        segments_iter, info = model.transcribe(
        audio_path,
        language=language if language else None,
        beam_size=5,  # Lower is fine for dialogue
        best_of=3,    # Reduce for speed since dialogue is usually clear
        word_timestamps=True,
        vad_filter=True,
        # vad_parameters=dict(
        #     min_silence_duration_ms=800,   # Longer pauses for dramatic effect
        #     threshold=0.3,                 # Lower to catch quiet dialogue over music
        #     min_speech_duration_ms=500,    # Longer to avoid music artifacts
        #     max_speech_duration_s=30,      # Handle long monologues
        # ),
        temperature=0.0,
        # compression_ratio_threshold=2.4,
        # log_prob_threshold=-0.8,           # More lenient for dialogue over music
        # no_speech_threshold=0.7,           # Higher to ignore music-only sections
        # condition_on_previous_text=True,   # Helps with character consistency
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

    # Run the CPU/GPU intensive transcription in a thread pool to avoid blocking the event loop
    loop = asyncio.get_running_loop()
    return await loop.run_in_executor(None, _transcribe_sync)