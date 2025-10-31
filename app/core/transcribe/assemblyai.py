from models import ProcessingConfig
from typing import Dict, Any, List
from dotenv import load_dotenv
import os
import asyncio
import httpx
import time
import aiofiles
from core.utils.logger import logger

load_dotenv()





async def transcribe_with_assemblyai(audio_path: str, config: ProcessingConfig) -> Dict[str, Any]:
    api_key = config.api.assemblyai_api_key or os.environ.get("ASSEMBLYAI_API_KEY")

    if not api_key:
        raise ValueError("AssemblyAI API key is required. Set it in config or ASSEMBLYAI_API_KEY environment variable.")
    
    base_url = "https://api.assemblyai.com"
    headers = {"authorization": api_key}
    
    # Upload the audio file
    logger.info("Uploading audio file to AssemblyAI")
    async with httpx.AsyncClient(timeout=httpx.Timeout(60.0, connect=10.0)) as client:
        # Use async file reading to avoid blocking the event loop
        async with aiofiles.open(audio_path, "rb") as f:
            file_content = await f.read()
            upload_response = await client.post(f"{base_url}/v2/upload", headers=headers, content=file_content)
            upload_response.raise_for_status()
            upload_url = upload_response.json()["upload_url"]
    
    # Prepare transcription data
    data = {
        "audio_url": upload_url,
        "speech_model": "universal"
    }
    
    # Handle language configuration
    input_language = config.video.input_language
    if input_language and input_language in list(LANGUAGE_NAME_TO_CODE.values()):
        # Use specific language
        data["language_code"] = input_language
        logger.info(f"Using specified language: {input_language}")
    elif input_language:
        # Invalid language code provided
        raise ValueError(f"Unsupported language code: {input_language}. Supported languages: {', '.join(list(LANGUAGE_NAME_TO_CODE.values()))}")
    else:
        # Default to automatic language detection if no language specified
        data["language_detection"] = True
        logger.info("No language specified, using automatic language detection")
    
    # Submit transcription request
    logger.info("Submitting transcription request")
    async with httpx.AsyncClient(timeout=httpx.Timeout(30.0, connect=10.0)) as client:
        transcript_response = await client.post(f"{base_url}/v2/transcript", headers=headers, json=data)
        transcript_response.raise_for_status()
        transcript_id = transcript_response.json()["id"]
    
    # Poll for completion
    polling_endpoint = f"{base_url}/v2/transcript/{transcript_id}"
    logger.info(f"Polling for transcription completion: {transcript_id}")

    # Use a single HTTP client with proper timeout and error handling
    async with httpx.AsyncClient(timeout=httpx.Timeout(30.0, connect=10.0)) as client:
        max_retries = 3
        retry_count = 0

        while retry_count < max_retries:
            try:
                polling_response = await client.get(polling_endpoint, headers=headers)
                polling_response.raise_for_status()
                result = polling_response.json()

                if result["status"] == "completed":
                    logger.info("Transcription completed successfully")
                    break
                elif result["status"] == "error":
                    raise RuntimeError(f"Transcription failed: {result.get('error', 'Unknown error')}")
                else:
                    logger.info(f"Transcription status: {result['status']}, waiting...")
                    await asyncio.sleep(3)

            except (httpx.TimeoutException, httpx.ConnectError) as e:
                retry_count += 1
                if retry_count >= max_retries:
                    raise RuntimeError(f"Polling failed after {max_retries} retries: {e}")
                logger.warning(f"Polling attempt {retry_count} failed: {e}, retrying...")
                await asyncio.sleep(2 ** retry_count)  # Exponential backoff
    
    # Convert to our standard format
    segments: List[Dict[str, Any]] = []
    print("assemblyai result", result)
    # Check if we have word-level segments
    if result.get("words"):
        # Group words into sentences/segments based on punctuation or pauses
        current_segment = {"start": 0.0, "end": 0.0, "text": ""}
        segment_words = []
        
        for word_info in result["words"]:
            word_text = word_info.get("text", "").strip()
            word_start = float(word_info.get("start", 0) / 1000.0)  # Convert ms to seconds
            word_end = float(word_info.get("end", 0) / 1000.0)
            
            if not segment_words:
                current_segment["start"] = word_start
            
            segment_words.append(word_text)
            current_segment["end"] = word_end
            
            # End segment on sentence-ending punctuation or after reasonable length
            if word_text.endswith(('.', '!', '?')) or len(segment_words) >= 20:
                current_segment["text"] = " ".join(segment_words).strip()
                if current_segment["text"]:
                    segments.append(current_segment.copy())
                segment_words = []
                current_segment = {"start": word_end, "end": word_end, "text": ""}
        
        # Add remaining words as final segment
        if segment_words:
            current_segment["text"] = " ".join(segment_words).strip()
            if current_segment["text"]:
                segments.append(current_segment)
    
    # If no word-level segments or segments are empty, create single segment
    if not segments:
        raise ValueError("No segments found in the transcription assemblyai")
    
    # Get detected or specified language
    language = result.get("language_code")
    
    return {"language": language, "segments": segments}


LANGUAGE_NAME_TO_CODE = {
    "Global English": "en",
    "Australian English": "en_au", 
    "British English": "en_uk",
    "US English": "en_us",
    "Spanish": "es",
    "French": "fr",
    "German": "de",
    "Italian": "it",
    "Portuguese": "pt",
    "Dutch": "nl",
    "Hindi": "hi",
    "Japanese": "ja",
    "Chinese": "zh",
    "Finnish": "fi",
    "Korean": "ko",
    "Polish": "pl",
    "Russian": "ru",
    "Turkish": "tr",
    "Ukrainian": "uk",
    "Vietnamese": "vi",
    "Afrikaans": "af",
    "Albanian": "sq",
    "Amharic": "am",
    "Arabic": "ar",
    "Armenian": "hy",
    "Assamese": "as",
    "Azerbaijani": "az",
    "Bashkir": "ba",
    "Basque": "eu",
    "Belarusian": "be",
    "Bengali": "bn",
    "Bosnian": "bs",
    "Breton": "br",
    "Bulgarian": "bg",
    "Burmese": "my",
    "Catalan": "ca",
    "Croatian": "hr",
    "Czech": "cs",
    "Danish": "da",
    "Estonian": "et",
    "Faroese": "fo",
    "Galician": "gl",
    "Georgian": "ka",
    "Greek": "el",
    "Gujarati": "gu",
    "Haitian": "ht",
    "Hausa": "ha",
    "Hawaiian": "haw",
    "Hebrew": "he",
    "Hungarian": "hu",
    "Icelandic": "is",
    "Indonesian": "id",
    "Javanese": "jw",
    "Kannada": "kn",
    "Kazakh": "kk",
    "Khmer": "km",
    "Lao": "lo",
    "Latin": "la",
    "Latvian": "lv",
    "Lingala": "ln",
    "Lithuanian": "lt",
    "Luxembourgish": "lb",
    "Macedonian": "mk",
    "Malagasy": "mg",
    "Malay": "ms",
    "Malayalam": "ml",
    "Maltese": "mt",
    "Maori": "mi",
    "Marathi": "mr",
    "Mongolian": "mn",
    "Nepali": "ne",
    "Norwegian": "no",
    "Norwegian Nynorsk": "nn",
    "Occitan": "oc",
    "Panjabi": "pa",
    "Pashto": "ps",
    "Persian": "fa",
    "Romanian": "ro",
    "Sanskrit": "sa",
    "Serbian": "sr",
    "Shona": "sn",
    "Sindhi": "sd",
    "Sinhala": "si",
    "Slovak": "sk",
    "Slovenian": "sl",
    "Somali": "so",
    "Sundanese": "su",
    "Swahili": "sw",
    "Swedish": "sv",
    "Tagalog": "tl",
    "Tajik": "tg",
    "Tamil": "ta",
    "Tatar": "tt",
    "Telugu": "te",
    "Thai": "th",
    "Tibetan": "bo",
    "Turkmen": "tk",
    "Urdu": "ur",
    "Uzbek": "uz",
    "Welsh": "cy",
    "Yiddish": "yi",
    "Yoruba": "yo"
}