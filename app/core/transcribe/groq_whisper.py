from typing import Dict, Any, List
from dotenv import load_dotenv
import os
from models import ProcessingConfig
from core.utils import logger
load_dotenv()

def transcribe_with_groq_whisper(audio_path: str, config: ProcessingConfig) -> Dict[str, Any]:
    from openai import OpenAI

    # Use the config for API key and model
    api_key = config.api.groq_api_key or os.environ.get("GROQ_API_KEY")
    if not api_key:
        raise ValueError("Groq API key is required. Set it in config or GROQ_API_KEY environment variable.")
    
    client = OpenAI(base_url="https://api.groq.com/openai/v1", api_key=api_key)
    logger.info("language groq whisper",config.video.input_language)
    with open(audio_path, "rb") as f:
        # Attempt to use verbose_json to get segments when supported
        transcript = client.audio.transcriptions.create(
            model=config.asr.groq_model or "whisper-large-v3",
            file=f,
            response_format="verbose_json",
            temperature=0.1,
            language=config.video.input_language
        )
    segments: List[Dict[str, Any]] = []
    # Map to our schema if segments are present
    if hasattr(transcript, "segments") and transcript.segments:
        for seg in transcript.segments:
            start = float(getattr(seg, "start", 0.0) or 0.0)
            end = float(getattr(seg, "end", start) or start)
            text = str(getattr(seg, "text", "")).strip()
            segments.append({"start": start, "end": end, "text": text})
    else:
        # Fallback to single full-text segment
        text = transcript.text.strip() if hasattr(transcript, "text") else ""
        segments.append({"start": 0.0, "end": 0.0, "text": text})
    language = getattr(transcript, "language", None)
    return {"language": language, "segments": segments}