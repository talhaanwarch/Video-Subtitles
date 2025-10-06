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

        if start is not None:
            start = float(start)
            end = float(end) if end is not None else start

            # Skip empty words
            if not text:
                continue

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
    This version includes robust logic to prevent word dropping and filter ASR artifacts.
    """
    if not words:
        return []

    # Filter out ASR artifacts and obvious errors
    filtered_words = []
    for word in words:
        word_duration = word['end'] - word['start']
        if word_duration > improbable_word_duration:
            logger.debug(f"Filtering improbable word: '{word['text']}' ({word_duration:.2f}s)")
            continue
        filtered_words.append(word)

    if not filtered_words:
        return []

    # Group words into sentences
    sentences = []
    current_sentence_words = []

    def finalize_sentence():
        """Helper function to create and append a sentence."""
        if current_sentence_words:
            sentence_text = ' '.join(w['text'] for w in current_sentence_words).strip()
            sentences.append({
                'start': current_sentence_words[0]['start'],
                'end': current_sentence_words[-1]['end'],
                'text': sentence_text,
            })

    for word in filtered_words:
        if not current_sentence_words:
            # Start the first sentence
            current_sentence_words.append(word)
        else:
            prev_word = current_sentence_words[-1]

            # Check for break conditions
            is_pause_break = (word['start'] - prev_word['end']) >= pause_threshold
            is_punctuation_break = prev_word['text'].strip().endswith(('.', '?', '!'))

            potential_duration = word['end'] - current_sentence_words[0]['start']
            is_duration_exceeded = potential_duration > max_sentence_duration

            potential_text_len = len(' '.join(w['text'] for w in current_sentence_words)) + len(word['text']) + 1
            is_length_exceeded = potential_text_len > max_sentence_chars

            # If any break condition is met, finalize the current sentence and start a new one
            if is_pause_break or is_punctuation_break or is_duration_exceeded or is_length_exceeded:
                finalize_sentence()
                current_sentence_words = [word]  # Start new sentence with current word
            else:
                # Otherwise, add the word to the current sentence
                current_sentence_words.append(word)

    # Finalize the very last sentence after the loop finishes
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
    # Get API key and endpoint from config or environment
    api_key = os.environ.get("RUNPOD_API_KEY")
    if not api_key:
        raise ValueError("RUNPOD_API_KEY is required. Set it in .env file.")
    
    endpoint_url = os.environ.get("RUNPOD_WHISPER_ENDPOINT")
    if not endpoint_url:
        raise ValueError("RUNPOD_WHISPER_ENDPOINT is required. Set it in .env file (e.g., https://api.runpod.ai/v2/YOUR_ENDPOINT_ID/runsync)")
    
    # Read and encode audio file
    logger.info(f"Reading audio file: {audio_path}")
    async with aiofiles.open(audio_path, "rb") as f:
        audio_content = await f.read()
    
    # Encode audio to base64
    audio_base64 = base64.b64encode(audio_content).decode('utf-8')
    
    # Prepare request payload for official RunPod Faster Whisper worker
    # Reference: https://github.com/runpod-workers/worker-faster_whisper
    model_name = config.asr.whisper_model or "turbo"
    language = config.video.input_language or None
    
    payload = {
        "input": {
            "audio_base64": audio_base64,
            "model": model_name,
            "language": language,  # None performs language detection
            "word_timestamps": True,
            "beam_size": 5,
            "best_of": 3,
            "temperature": 0.2,
            "enable_vad": True,  # Official worker uses enable_vad, not vad_filter
            "compression_ratio_threshold": 2.4,
            "logprob_threshold": -0.8,  # Note: logprob not log_prob
            "no_speech_threshold": 0.7,
            "condition_on_previous_text": True,
        }
    }
    
    logger.info(f"Sending transcription request to RunPod (model: {model_name}, language: {language})")
    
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
            raise RuntimeError(f"RunPod API request timed out after 300 seconds")
        except httpx.HTTPStatusError as e:
            raise RuntimeError(f"RunPod API request failed: {e.response.status_code} - {e.response.text}")
        except Exception as e:
            raise RuntimeError(f"RunPod API request failed: {str(e)}")
        
        # Extract output from response
        # Handle both direct response and wrapped response formats
        if "output" in result:
            # Wrapped response format (async endpoints)
            output = result["output"]
        else:
            # Direct response format
            output = result
        
        # Check for errors
        if "error" in output:
            raise RuntimeError(f"RunPod transcription failed: {output['error']}")
        
        if not output:
            raise ValueError("No output received from RunPod")
    
    # Process official RunPod Faster Whisper worker output
    # Reference: https://github.com/runpod-workers/worker-faster_whisper
    
    if "segments" not in output:
        raise ValueError(f"No segments found in RunPod output")
    
    raw_segments = output["segments"]
    
    # Check if segments have word-level timestamps
    has_words = any("words" in seg for seg in raw_segments if seg)
    
    if has_words:
        # Process word-level data and convert to sentences
        all_words: List[Dict[str, Any]] = []
        for seg in raw_segments:
            if "words" in seg and seg["words"]:
                segment_words = process_word_items(seg["words"])
                all_words.extend(segment_words)
        
        if all_words:
            segments = words_to_sentences(all_words)
        else:
            # Fallback to segment-level if no words extracted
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
        # Use segment-level data directly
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
    
    logger.info(f"RunPod transcription completed: {len(segments)} segments, language: {detected_language}")
    
    return {
        "language": detected_language,
        "segments": segments
    }

