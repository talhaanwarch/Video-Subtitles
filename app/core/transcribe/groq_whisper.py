from typing import Dict, Any, List
from dotenv import load_dotenv
from openai import AsyncOpenAI
import os,json,httpx
import aiofiles
from models import ProcessingConfig
from core.utils.logger import logger
load_dotenv()

async def transcribe_with_groq_whisper(audio_path: str, config: ProcessingConfig) -> Dict[str, Any]:
    

    # Use the config for API key and model
    api_key = config.api.groq_api_key or os.environ.get("GROQ_API_KEY")
    if not api_key:
        raise ValueError("Groq API key is required. Set it in config or GROQ_API_KEY environment variable.")

    client = AsyncOpenAI(
        base_url="https://api.groq.com/openai/v1",
        api_key=api_key,
        timeout=httpx.Timeout(60.0, connect=10.0)  # 60s total, 10s connect
    )
    timestamp_granularities="word"

    # Use async file reading to avoid blocking the event loop with proper error handling
    try:
        async with aiofiles.open(audio_path, "rb") as f:
            file_content = await f.read()
            # Attempt to use verbose_json to get segments when supported
            transcript = await client.audio.transcriptions.create(
                model=config.asr.groq_model or "whisper-large-v3-turbo",
                file=("audio.wav", file_content, "audio/wav"),  # Provide filename and content
                response_format="verbose_json",
                temperature=0.1,
                language=config.video.input_language,
                timestamp_granularities=[timestamp_granularities]
            )
    except FileNotFoundError:
        raise FileNotFoundError(f"Audio file not found: {audio_path}")
    except PermissionError:
        raise PermissionError(f"Permission denied reading audio file: {audio_path}")
    except Exception as e:
        raise RuntimeError(f"Failed to read audio file {audio_path}: {e}")
    
    segments: List[Dict[str, Any]] = []
    
    if timestamp_granularities == "segment":
        if hasattr(transcript, "segments") and transcript.segments:
            segments = process_items(transcript.segments, "segment", "text")
        else:
            raise ValueError("No segments found in the transcription groq whisper")
    
    elif timestamp_granularities == "word":
        if hasattr(transcript, "words") and transcript.words:
            segments = process_items(transcript.words, "word", "word")
            language = getattr(transcript, "language", None)
            segments = words_to_sentences(segments, language=language or "en")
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
    # --- NEW: Filter for impossibly long words ---
    improbable_word_duration: float = 5.0,
    max_sentence_duration: float = 10.0,
    max_sentence_chars: int = 80,
    language: str = "en"                     # Language code for punctuation rules
) -> List[Dict[str, Any]]:
    """
    Converts word-level transcriptions into sentence-level segments.
    This version includes robust logic to prevent word dropping and filter ASR artifacts.
    """
    # Comprehensive punctuation mapping for different languages
    SENTENCE_ENDING_PUNCTUATION = {
        # Western languages
        "en": {".", "?", "!", ":"},  # English
        "es": {".", "¿", "?", "¡", "!", ":"},  # Spanish
        "fr": {".", "?", "!", ":"},  # French
        "de": {".", "?", "!", ":"},  # German
        "it": {".", "?", "!", ":"},  # Italian
        "pt": {".", "¿", "?", "¡", "!", ":"},  # Portuguese
        "nl": {".", "?", "!", ":"},  # Dutch
        "da": {".", "?", "!", ":"},  # Danish
        "sv": {".", "?", "!", ":"},  # Swedish
        "no": {".", "?", "!", ":"},  # Norwegian
        "fi": {".", "?", "!", ":"},  # Finnish

        # Asian languages
        "zh": {"。", "？", "！", "：", ".", "?", "!", ":"},  # Chinese (includes English for mixed text)
        "ja": {"。", "？", "！", "：", ".", "?", "!", ":"},  # Japanese (includes English for mixed text)
        "ko": {".", "？", "！", "：", ".", "?", "!", ":"},  # Korean (includes English for mixed text)

        # Middle Eastern languages
        "ar": {".", "؟", "!", ":", "۔"},  # Arabic (includes Arabic period)
        "he": {".", "?", "!", ":"},  # Hebrew
        "fa": {".", "؟", "!", ":", "۔"},  # Persian/Farsi

        # Indic languages
        "hi": {".", "?", "!", ":", "|"},  # Hindi
        "ur": {".", "؟", "!", ":", "۔"},  # Urdu
        "bn": {".", "?", "!", ":", "|"},  # Bengali
        "ta": {".", "?", "!", ":"},  # Tamil

        # Cyrillic languages
        "ru": {".", "?", "!", ":"},  # Russian
        "uk": {".", "?", "!", ":"},  # Ukrainian
        "bg": {".", "?", "!", ":"},  # Bulgarian
        "sr": {".", "?", "!", ":"},  # Serbian
        "hr": {".", "?", "!", ":"},  # Croatian
        "cs": {".", "?", "!", ":"},  # Czech
        "sk": {".", "?", "!", ":"},  # Slovak
        "pl": {".", "?", "!", ":"},  # Polish
        "sl": {".", "?", "!", ":"},  # Slovenian

        # Other languages
        "th": {".", "?", "!", ":", "ๆ"},  # Thai
        "vi": {".", "?", "!", ":"},  # Vietnamese
        "tr": {".", "?", "!", ":"},  # Turkish
        "el": {".", ";", "?", "!", ":"},  # Greek (semicolon also used as question mark)
        "hu": {".", "?", "!", ":"},  # Hungarian
        "ro": {".", "?", "!", ":", "؛"},  # Romanian
        "et": {".", "?", "!", ":"},  # Estonian
        "lv": {".", "?", "!", ":"},  # Latvian
        "lt": {".", "?", "!", ":"},  # Lithuanian
        "mt": {".", "?", "!", ":"},  # Maltese
        "ga": {".", "?", "!", ":"},  # Irish
        "cy": {".", "?", "!", ":"},  # Welsh
        "eu": {".", "?", "!", ":"},  # Basque
        "ca": {".", "?", "!", ":"},  # Catalan
        "gl": {".", "?", "!", ":"},  # Galician
        "sq": {".", "?", "!", ":"},  # Albanian

        # Default fallback - English punctuation
        "default": {".", "?", "!", ":"}
    }

    # Get punctuation for the specified language
    punctuation_marks = SENTENCE_ENDING_PUNCTUATION.get(language.lower(), SENTENCE_ENDING_PUNCTUATION["default"])

    if not words:
        return []

    # --- Step 1: Filter out ASR artifacts and obvious errors ---
    # We now filter both impossibly long words and short, isolated words.
    
    # NOTE: I'm removing the old "isolated word" filter for now as it can be too aggressive.
    # The primary issue is the long-duration hallucination, which the new filter handles.
    # If you still see noise, we can add the isolated word filter back in a safer way.
    
    filtered_words = []
    for word in words:
        word_duration = word['end'] - word['start']
        if word_duration > improbable_word_duration:
            logger.info(f"Removing improbable word: '{word['text']}' with duration {word_duration:.2f}s")
            continue
        filtered_words.append(word)

    if not filtered_words:
        return []

    # --- Step 2: Group words into sentences (Rewritten for robustness) ---
    sentences = []
    current_sentence_words = []

    def finalize_sentence():
        """Helper function to create and append a sentence."""
        if current_sentence_words:
            sentence_text = ' '.join(w['text'] for w in current_sentence_words).strip()

            # Apply reference-like formatting: capitalize first word, preserve natural punctuation
            if sentence_text:
                # Check if previous sentence (if any) ended with proper sentence-ending punctuation
                should_capitalize = True
                if sentences:  # If this isn't the first sentence
                    prev_sentence_text = sentences[-1]['text'].strip()
                    # Only capitalize if previous sentence ended with sentence-ending punctuation
                    should_capitalize = prev_sentence_text.endswith(tuple(punctuation_marks))

                # Capitalize first letter only if previous sentence was properly ended
                if should_capitalize:
                    sentence_text = sentence_text[0].upper() + sentence_text[1:] if sentence_text else sentence_text

                # Only add punctuation if the last word in transcript already has it
                # Check if the last word in current_sentence_words ends with punctuation
                last_word = current_sentence_words[-1]['text'].strip()
                needs_punctuation = not last_word.endswith(tuple(punctuation_marks))

                # Only add punctuation if it's missing AND the last word should naturally have it
                if needs_punctuation and not last_word.endswith(tuple(punctuation_marks)):
                    # Only add punctuation for certain languages that commonly use it
                    # Don't force punctuation for languages that don't typically use ending punctuation
                    if language.lower() not in ['th']:  # Thai doesn't use ending punctuation
                        # Use the most common sentence-ending punctuation for the language
                        default_ending = '.'
                        if language.lower() in ['ar', 'fa', 'ur']:  # Arabic, Persian, Urdu
                            default_ending = '۔'  # Arabic period
                        elif language.lower() in ['zh', 'ja']:  # Chinese, Japanese
                            default_ending = '。'  # Full-width period
                        elif language.lower() == 'hi':  # Hindi
                            default_ending = '।'  # Devanagari period

                        sentence_text += default_ending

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
            is_punctuation_break = prev_word['text'].strip().endswith(tuple(punctuation_marks))
            
            potential_duration = word['end'] - current_sentence_words[0]['start']
            is_duration_exceeded = potential_duration > max_sentence_duration
            
            potential_text_len = len(' '.join(w['text'] for w in current_sentence_words)) + len(word['text']) + 1
            is_length_exceeded = potential_text_len > max_sentence_chars

            # If any break condition is met, finalize the current sentence and start a new one
            if is_pause_break or is_punctuation_break or is_duration_exceeded or is_length_exceeded:
                finalize_sentence()
                current_sentence_words = [word] # Start new sentence with current word
            else:
                # Otherwise, add the word to the current sentence
                current_sentence_words.append(word)

    # Finalize the very last sentence after the loop finishes
    finalize_sentence()

    return sentences