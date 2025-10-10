import base64
import os
from typing import Dict, Any, List
from dotenv import load_dotenv
import httpx
import aiofiles

from models import ProcessingConfig
from core.utils.logger import logger

load_dotenv()


def process_word_items(words) -> List[Dict[str, Any]]:
    """Process word-level data from RunPod whisper response"""
    processed_words: List[Dict[str, Any]] = []

    for word in words:
        # Handle both dict and object formats
        if isinstance(word, dict):
            start = word.get('start')
            end = word.get('end')
            text = word.get('word', word.get('text', '')).strip()
        else:
            start = getattr(word, 'start', None)
            end = getattr(word, 'end', None)
            text = str(getattr(word, 'word', getattr(word, 'text', ''))).strip()

        if start is not None and text:
            start = float(start)
            end = float(end) if end is not None else start
            processed_words.append({"start": start, "end": end, "text": text})

    return processed_words


def words_to_sentences(
    words: List[Dict[str, Any]],
    pause_threshold: float = 0.8,
    improbable_word_duration: float = 5.0,
    max_sentence_duration: float = 10.0,
    max_sentence_chars: int = 80
) -> List[Dict[str, Any]]:
    """
    Converts word-level transcriptions into sentence-level segments.
    Filters ASR artifacts and groups words based on pauses, punctuation, duration, and length.
    """
    if not words:
        return []

    # Filter out ASR artifacts (e.g., impossibly long words)
    filtered_words = [w for w in words if (w['end'] - w['start']) <= improbable_word_duration]
    
    if not filtered_words:
        return []

    sentences = []
    current_sentence_words = []

    def finalize_sentence():
        if current_sentence_words:
            sentences.append({
                'start': current_sentence_words[0]['start'],
                'end': current_sentence_words[-1]['end'],
                'text': ' '.join(w['text'] for w in current_sentence_words).strip(),
            })

    for word in filtered_words:
        if not current_sentence_words:
            current_sentence_words.append(word)
        else:
            prev_word = current_sentence_words[-1]
            
            # Check break conditions
            pause_break = (word['start'] - prev_word['end']) >= pause_threshold
            punctuation_break = prev_word['text'].strip().endswith(('.', '?', '!'))
            duration_exceeded = (word['end'] - current_sentence_words[0]['start']) > max_sentence_duration
            length_exceeded = len(' '.join(w['text'] for w in current_sentence_words)) + len(word['text']) + 1 > max_sentence_chars

            if pause_break or punctuation_break or duration_exceeded or length_exceeded:
                finalize_sentence()
                current_sentence_words = [word]
            else:
                current_sentence_words.append(word)

    finalize_sentence()
    return sentences


async def transcribe_with_runpod_whisper(audio_path: str, config: ProcessingConfig) -> Dict[str, Any]:
    """
    Transcribe audio using RunPod's faster-whisper API endpoint.
    
    Args:
        audio_path: Path to the audio file
        config: Processing configuration
        
    Returns:
        Dict containing language and segments
    """
    # Validate environment variables
    api_key = os.environ.get("RUNPOD_API_KEY")
    endpoint_url = os.environ.get("RUNPOD_WHISPER_ENDPOINT")
    
    if not api_key:
        raise ValueError("RUNPOD_API_KEY is required. Set it in .env file.")
    if not endpoint_url:
        raise ValueError("RUNPOD_WHISPER_ENDPOINT is required. Set it in .env file.")
    
     # Prepare request payload
    model_name = config.asr.whisper_model or "turbo"
    language = config.video.input_language or None
    logger.info(f"runpod whisper model and language  {model_name} {language}")

    # Read and encode audio file to base64
    async with aiofiles.open(audio_path, "rb") as f:
        audio_content = await f.read()
    audio_base64 = base64.b64encode(audio_content).decode('utf-8')
    
   
    
    payload = {
        "input": {
            "audio_base64": audio_base64,
            "model": model_name,
            "language": language,
            "word_timestamps": True,
            "beam_size": 5,
            "best_of": 3,
            "temperature": 0.2,
            "enable_vad": True,
            "compression_ratio_threshold": 2.4,
            "logprob_threshold": -0.8,
            "no_speech_threshold": 0.7,
            "condition_on_previous_text": True,
        }
    }
    
    logger.info(f"Transcribing with RunPod (model: {model_name}, language: {language or 'auto'})")
    
    # Make async request to RunPod API
    async with httpx.AsyncClient(timeout=httpx.Timeout(300.0, connect=10.0)) as client:
        try:
            response = await client.post(
                endpoint_url,
                json=payload,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                }
            )
            response.raise_for_status()
            result = response.json()
            
        except httpx.TimeoutException:
            raise RuntimeError("RunPod API request timed out after 300 seconds")
        except httpx.HTTPStatusError as e:
            raise RuntimeError(f"RunPod API error {e.response.status_code}: {e.response.text}")
        except Exception as e:
            raise RuntimeError(f"RunPod API request failed: {str(e)}")
        
        # Extract output from response (handle different response formats)
        if "output" in result:
            output = result["output"]
        elif "result" in result:
            output = result["result"]
        else:
            # Check if it's just job metadata without actual results
            if "status" in result and "id" in result and "segments" not in result:
                error_msg = result.get('error', 'No transcription output returned')
                raise RuntimeError(f"RunPod job failed: {error_msg}")
            output = result
        
        # Validate output
        if not output:
            raise ValueError("No output received from RunPod")
        if "error" in output:
            raise RuntimeError(f"RunPod transcription failed: {output['error']}")
    
    # Validate and extract segments
    if "segments" not in output:
        raise ValueError(f"No segments found in RunPod output. Available keys: {list(output.keys())}")
    
    raw_segments = output["segments"]
    
    # RunPod can return word timestamps in two formats:
    # 1. Top-level "word_timestamps" array (official RunPod worker format)
    # 2. Inside each segment as "words" array (some custom workers)
    has_top_level_words = "word_timestamps" in output and output["word_timestamps"]
    has_segment_words = any("words" in seg for seg in raw_segments if seg)
    
    if has_top_level_words:
        # Use top-level word_timestamps (official RunPod format)
        all_words = process_word_items(output["word_timestamps"])
        if all_words:
            segments = words_to_sentences(all_words)
        else:
            # Fallback to segment-level data
            segments = [
                {
                    "start": float(seg.get("start", 0.0)),
                    "end": float(seg.get("end", 0.0)),
                    "text": seg.get("text", "").strip()
                }
                for seg in raw_segments
                if seg.get("text", "").strip()
            ]
    elif has_segment_words:
        # Use segment-level words (some custom workers)
        all_words: List[Dict[str, Any]] = []
        for seg in raw_segments:
            if "words" in seg and seg["words"]:
                all_words.extend(process_word_items(seg["words"]))
        
        if all_words:
            segments = words_to_sentences(all_words)
        else:
            # Fallback to segment-level data
            segments = [
                {
                    "start": float(seg.get("start", 0.0)),
                    "end": float(seg.get("end", 0.0)),
                    "text": seg.get("text", "").strip()
                }
                for seg in raw_segments
                if seg.get("text", "").strip()
            ]
    else:
        # No word-level timestamps, use segment-level data directly
        segments = [
            {
                "start": float(seg.get("start", 0.0)),
                "end": float(seg.get("end", 0.0)),
                "text": seg.get("text", "").strip()
            }
            for seg in raw_segments
            if seg.get("text", "").strip()
        ]
    
    if not segments:
        raise ValueError("No valid segments generated from RunPod output")
    
    # Extract language from response
    detected_language = output.get("detected_language") or output.get("language") or language
    
    logger.info(f"Transcription completed: {len(segments)} segments, language: {detected_language}")
    
    return {
        "language": detected_language,
        "segments": segments
    }

