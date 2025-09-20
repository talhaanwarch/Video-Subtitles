from typing import Dict, Any, List
from dotenv import load_dotenv
from openai import OpenAI
import os,json
from models import ProcessingConfig
from core.utils import logger
load_dotenv()

def transcribe_with_groq_whisper(audio_path: str, config: ProcessingConfig) -> Dict[str, Any]:
    

    # Use the config for API key and model
    api_key = config.api.groq_api_key or os.environ.get("GROQ_API_KEY")
    if not api_key:
        raise ValueError("Groq API key is required. Set it in config or GROQ_API_KEY environment variable.")
    
    client = OpenAI(base_url="https://api.groq.com/openai/v1", api_key=api_key)
    logger.info(f"language groq whisper {config.video.input_language}")
    timestamp_granularities="word"
    with open(audio_path, "rb") as f:
        # Attempt to use verbose_json to get segments when supported
        transcript = client.audio.transcriptions.create(
            model=config.asr.groq_model or "whisper-large-v3-turbo",
            file=f,
            response_format="verbose_json",
            temperature=0.1,
            language=config.video.input_language,
            timestamp_granularities=[timestamp_granularities]
        )
    
    segments: List[Dict[str, Any]] = []
    
    if timestamp_granularities == "segment":
        if hasattr(transcript, "segments") and transcript.segments:
            segments = process_items(transcript.segments, "segment", "text")
        else:
            raise ValueError("No segments found in the transcription groq whisper")
    
    elif timestamp_granularities == "word":
        if hasattr(transcript, "words") and transcript.words:
            segments = process_items(transcript.words, "word", "word")
            segments = words_to_sentences(segments)
        else:
            raise ValueError("No words found in the transcription groq whisper")
    
    else:
        raise ValueError(f"Unsupported timestamp granularity: {timestamp_granularities}")
    
    language = getattr(transcript, "language", None)
    return {"language": language, "segments": segments}

def process_items(items, item_type: str, text_field: str = "text") -> List[Dict[str, Any]]:
    """Generic function to process segments or words"""
    processed_items: List[Dict[str, Any]] = []
    
    for item in items:
        # Skip items with high no_speech_prob for segments
        if getattr(item, "no_speech_prob", 0) > 0.9:
            logger.info(f"no_speech_prob is {getattr(item, 'no_speech_prob')} for {item_type} {item}")
            continue
            
        start = float(getattr(item, "start"))
        if not start:
            logger.error(f"start is None for {item_type} {item}")
            continue
            
        end = float(getattr(item, "end", start) or start)
        text = str(getattr(item, text_field, "")).strip()
        processed_items.append({"start": start, "end": end, "text": text})
        
    return processed_items

def words_to_sentences(
    words: List[Dict[str, Any]],
    pause_threshold: float = 0.8,
    min_sentence_len: int = 1,
    isolation_threshold: float = 1.5,
    max_isolated_word_duration: float = 1.0,
    # --- NEW PARAMETERS for better segmentation ---
    max_sentence_duration: float = 10.0, # Max duration of a single subtitle segment in seconds
    max_sentence_chars: int = 80          # Max character length of a single subtitle segment
) -> List[Dict[str, Any]]:
    """
    Converts word-level transcriptions into sentence-level segments with duration and length constraints.
    """
    if not words:
        return []

    # --- Step 1: Filter out short, isolated words (same as before) ---
    filtered_words = []
    num_words = len(words)
    for i in range(num_words):
        word = words[i]
        gap_before = word['start'] - (words[i-1]['end'] if i > 0 else 0)
        gap_after = (words[i+1]['start'] if i < num_words - 1 else word['end'] + isolation_threshold) - word['end']
        total_silence = gap_before + gap_after
        word_duration = word['end'] - word['start']

        if total_silence > isolation_threshold and word_duration < max_isolated_word_duration:
            logger.info(f"Removing isolated word: {word['text']} at {word['start']:.2f}s")
            continue
        filtered_words.append(word)

    if not filtered_words:
        return []

    # --- Step 2: Group words into sentences with new constraints ---
    sentences = []
    current_sentence_words = []
    
    for word in filtered_words:
        if not current_sentence_words:
            current_sentence_words.append(word)
        else:
            prev_word = current_sentence_words[-1]
            
            # --- UPDATED: Check for all break conditions ---
            is_pause_break = (word['start'] - prev_word['end']) >= pause_threshold
            is_punctuation_break = prev_word['text'].strip().endswith(('.', '?', '!'))
            
            # Check duration of the potential new sentence
            potential_duration = word['end'] - current_sentence_words[0]['start']
            is_duration_exceeded = potential_duration > max_sentence_duration
            
            # Check character length of the potential new sentence
            potential_text = ' '.join(w['text'] for w in current_sentence_words) + ' ' + word['text']
            is_length_exceeded = len(potential_text) > max_sentence_chars
            
            # If adding the new word would exceed limits, finalize the current sentence first
            if is_pause_break or is_punctuation_break or is_duration_exceeded or is_length_exceeded:
                if len(current_sentence_words) >= min_sentence_len:
                    sentence_text = ' '.join(w['text'] for w in current_sentence_words).strip()
                    sentences.append({
                        'start': current_sentence_words[0]['start'],
                        'end': current_sentence_words[-1]['end'],
                        'text': sentence_text,
                    })
                # Start a new sentence with the current word
                current_sentence_words = [word]
            else:
                # Otherwise, continue the current sentence
                current_sentence_words.append(word)

    # Add the last remaining sentence
    if current_sentence_words and len(current_sentence_words) >= min_sentence_len:
        sentence_text = ' '.join(w['text'] for w in current_sentence_words).strip()
        sentences.append({
            'start': current_sentence_words[0]['start'],
            'end': current_sentence_words[-1]['end'],
            'text': sentence_text,
        })

    return sentences