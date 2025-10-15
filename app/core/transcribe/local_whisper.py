import asyncio
from pathlib import Path
from typing import Dict, Any, List
from models import ProcessingConfig
from core.utils.logger import logger

try:
    from faster_whisper import WhisperModel
except Exception as e:
    logger.error(f"Failed to import faster-whisper: {e}")


def process_word_items(words) -> List[Dict[str, Any]]:
    """Process word-level data from faster_whisper segments"""
    processed_words: List[Dict[str, Any]] = []
    skipped_words = 0

    for word in words:
        if hasattr(word, 'start') and word.start is not None:
            start = float(word.start)
            end = float(word.end) if hasattr(word, 'end') and word.end is not None else start
            text = str(word.word).strip() if hasattr(word, 'word') else ""

            # Skip empty words
            if not text:
                skipped_words += 1
                continue

            processed_words.append({"start": start, "end": end, "text": text})

    if skipped_words > 0:
        logger.info(f"Skipped {skipped_words} empty words during processing")
    
    return processed_words


def process_segment_items(segments) -> List[Dict[str, Any]]:
    """Process segment-level data from faster_whisper"""
    processed_segments: List[Dict[str, Any]] = []
    
    for segment in segments:
        # Skip segments with high no_speech_prob (similar to groq_whisper)
        if hasattr(segment, 'no_speech_prob') and segment.no_speech_prob > 0.9:
            logger.info(f"no_speech_prob is {segment.no_speech_prob} for segment {segment}")
            continue
            
        start = float(segment.start) if hasattr(segment, 'start') and segment.start is not None else 0.0
        end = float(segment.end) if hasattr(segment, 'end') and segment.end is not None else start
        text = str(segment.text).strip() if hasattr(segment, 'text') else ""
        
        # Skip empty segments
        if not text:
            continue
            
        processed_segments.append({"start": start, "end": end, "text": text})
        
    return processed_segments


def words_to_sentences(
    words: List[Dict[str, Any]],
    pause_threshold: float = 0.8,
    # --- NEW: Filter for impossibly long words ---
    improbable_word_duration: float = 10.0,  # Increased from 5.0 to 10.0
    max_sentence_duration: float = 15.0,     # Increased from 10.0 to 15.0
    max_sentence_chars: int = 120            # Increased from 80 to 120
) -> List[Dict[str, Any]]:
    """
    Converts word-level transcriptions into sentence-level segments.
    This version includes robust logic to prevent word dropping and filter ASR artifacts.
    """
    if not words:
        return []

    # --- Step 1: Filter out ASR artifacts and obvious errors ---
    filtered_words = []
    filtered_count = 0
    for word in words:
        word_duration = word['end'] - word['start']
        if word_duration > improbable_word_duration:
            logger.info(f"Removing improbable word: '{word['text']}' with duration {word_duration:.2f}s")
            filtered_count += 1
            continue
        filtered_words.append(word)

    if filtered_count > 0:
        logger.info(f"Filtered out {filtered_count} words with improbable durations")

    if not filtered_words:
        logger.warning("No words remaining after filtering - returning empty segments")
        return []

    # --- Step 2: Group words into sentences (Rewritten for robustness) ---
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
                if is_pause_break:
                    logger.debug(f"Sentence break due to pause: {word['start'] - prev_word['end']:.2f}s")
                elif is_punctuation_break:
                    logger.debug(f"Sentence break due to punctuation: {prev_word['text']}")
                elif is_duration_exceeded:
                    logger.debug(f"Sentence break due to duration: {potential_duration:.2f}s")
                elif is_length_exceeded:
                    logger.debug(f"Sentence break due to length: {potential_text_len} chars")
                
                finalize_sentence()
                current_sentence_words = [word] # Start new sentence with current word
            else:
                # Otherwise, add the word to the current sentence
                current_sentence_words.append(word)

    # Finalize the very last sentence after the loop finishes
    finalize_sentence()
    
    logger.info(f"Created {len(sentences)} sentences from {len(filtered_words)} words")
    
    return sentences


async def transcribe_with_local_whisper(audio_path: str, config: ProcessingConfig) -> Dict[str, Any]:
    """
    Transcribe audio using local Whisper model with configurable timestamp granularities.
    
    Args:
        audio_path: Path to the audio file to transcribe
        config: Processing configuration containing model and language settings
    
    Returns:
        Dict containing language and segments with timestamps and text
        
    Note: Runs in thread pool to avoid blocking the event loop
    """
    timestamp_granularities: str = "segment"
    def _transcribe_sync():
        """Synchronous transcription logic to run in thread pool"""
        model_name = config.asr.whisper_model or "large-v3"
        language = config.video.input_language or None
        model = WhisperModel(model_name, device="auto", compute_type="float16")
        logger.info(f"model name and language local whisper {model_name} {language}")
        segments_iter, info = model.transcribe(
        audio_path,
        language=language if language else None,
        beam_size=15,  # Higher for better accuracy
        best_of=5,    # Higher for better accuracy
        word_timestamps=True,
        vad_filter=True,
        vad_parameters=dict(
            min_silence_duration_ms=250,   # Even shorter pauses for quiet speech
            threshold=0.15,                # Lower threshold for very quiet speech
            min_speech_duration_ms=200,    # Shorter minimum speech duration
            max_speech_duration_s=45,      # Balanced duration
            speech_pad_ms=100,             # Add padding to speech segments
        ),
        temperature=(0.0, 0.2, 0.4, 0.6, 0.8, 1.0),  # Temperature sampling for diversity
        compression_ratio_threshold=2.0,   # Lower threshold to catch more content
        log_prob_threshold=-1.0,           # More lenient for various content
        no_speech_threshold=0.5,           # Even lower to include more potential speech
        condition_on_previous_text=True,   # Critical for continuity between segments
        initial_prompt="",                 # Empty prompt to avoid bias
        suppress_tokens=[-1],              # Suppress only special tokens
    )

        # Process segments based on timestamp_granularities
        segments: List[Dict[str, Any]] = []
        
        if timestamp_granularities == "segment":
            # Use segment-level processing (similar to groq_whisper)
            segments_list = list(segments_iter)  # Convert iterator to list
            segments = process_segment_items(segments_list)
            logger.info(f"Processed {len(segments)} segments using segment-level granularity")
            
        elif timestamp_granularities == "word":
            # Use word-level processing and convert to sentences (existing approach)
            all_words: List[Dict[str, Any]] = []
            segment_count = 0
            total_duration = 0.0

            for seg in segments_iter:
                segment_count += 1
                seg_duration = (seg.end or 0) - (seg.start or 0)
                total_duration += seg_duration
                
                # Check if segment has word-level data
                if hasattr(seg, 'words') and seg.words:
                    # Process words from this segment
                    segment_words = process_word_items(seg.words)
                    all_words.extend(segment_words)
                    logger.debug(f"Segment {segment_count}: {len(segment_words)} words, duration: {seg_duration:.2f}s")
                else:
                    # Fallback: if no word data, use the segment text directly
                    logger.warning(f"No word-level data found in segment {segment_count}, using segment text directly")
                    all_words.append({
                        "start": float(seg.start or 0.0),
                        "end": float(seg.end or (seg.start or 0.0)),
                        "text": (seg.text or "").strip(),
                    })

            logger.info(f"Processed {segment_count} segments with total duration {total_duration:.2f}s")

            # Convert words to sentences
            segments = words_to_sentences(all_words)
            
        else:
            raise ValueError(f"Unsupported timestamp granularity: {timestamp_granularities}")

        language = getattr(info, "language", None)
        return {"language": language, "segments": segments}

    # Run the CPU/GPU intensive transcription in a thread pool to avoid blocking the event loop
    loop = asyncio.get_running_loop()
    return await loop.run_in_executor(None, _transcribe_sync)