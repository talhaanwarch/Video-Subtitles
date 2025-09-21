
from typing import Dict, Any, List, Optional
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

from core.utils.logger import logger
from core.llm.base import process_segments_with_summary, create_transcript_summary
from core.transcribe.utils import read_json, write_json
from models import ProcessingConfig


def get_translation_system_prompt(target_lang: str) -> str:
    """Generate system prompt for translation with summary context."""
    logger.info(f"Translation system prompt: {target_lang}")
    return (
        f"You are translating a transcript to {target_lang}. "
        f"Use the provided context summary to maintain consistency and accuracy.\n\n"
        
        f"TRANSLATION REQUIREMENTS:\n"
        f"1. Translate the MEANING from source language to {target_lang}\n"
        f"2. DO NOT transliterate - translate actual meaning and concepts\n"
        f"3. Use the context summary to understand technical terms and proper nouns\n"
        f"4. Maintain consistency with terminology throughout the translation\n"
        f"5. Preserve natural flow and style appropriate for {target_lang}\n"
        f"6. Keep the same number of segments with identical timestamps\n\n"
        
        f"CRITICAL RULES:\n"
        f"- NEVER alter timestamps (start/end values) - they must remain identical\n"
        f"- NEVER transliterate - always translate meaning\n"
        f"- Use summary context for consistent translation of technical terms\n"
        f"- Maintain the speaker's tone and style in {target_lang}\n"
        f"- Preserve proper nouns when appropriate (names, brands, etc.)\n\n"
        
        f"CONTEXT USAGE:\n"
        f"- Use the summary to understand the subject matter and domain\n"
        f"- Apply consistent terminology based on the context\n"
        f"- Resolve ambiguous terms using the overall topic understanding\n"
        f"- Maintain consistency with names and technical terms\n\n"
        
        f"OUTPUT FORMAT:\n"
        f"Return a JSON object with 'segments' key containing the translated array.\n"
        f"Each segment must have: start, end, text fields.\n"
        f"Do not include explanations or markdown - JSON only.\n\n"
        
        f"Example:\n"
        f"Input: [{{\"start\": 0.0, \"end\": 2.0, \"text\": \"Hello everyone, welcome to our show\"}}]\n"
        f"Output (Spanish): {{\"segments\": [{{\"start\": 0.0, \"end\": 2.0, \"text\": \"Hola a todos, bienvenidos a nuestro programa\"}}]}}"
    )





async def translate_with_llm(
    segments: List[Dict[str, Any]],
    target_lang: str,
    config: ProcessingConfig,
    summary: Optional[str] = None
) -> List[Dict[str, Any]]:
    """
    Translate transcript segments using LLM with summary context.
    
    Args:
        segments: List of transcript segments to translate
        target_lang: Target language for translation
        config: Processing configuration
        summary: Pre-generated summary for context (if None, will generate one)
    
    Returns:
        Translated segments with preserved timestamps
    """
    if not segments:
        return []
    
    logger.info(f"Starting translation of {len(segments)} segments to {target_lang}")
    
    # Generate summary if not provided
    if summary is None:
        logger.info("Generating summary for translation context")
        summary = await create_transcript_summary(segments, config)
    else:
        logger.info("Using provided summary for translation context")

    # Use the new simplified processing function
    system_prompt = get_translation_system_prompt(target_lang)
    translated_segments = await process_segments_with_summary(
        segments=segments,
        config=config,
        system_prompt=system_prompt,
        summary=summary
    )
    
    logger.info(f"Translation completed for {len(translated_segments)} segments")
    return translated_segments


async def translate_subtitles_from_json(
    json_path: Path, 
    work_dir: Path, 
    config: ProcessingConfig, 
    summary: Optional[str] = None
) -> Path:
    """
    Translate subtitles from JSON file and save translated version.
    
    Args:
        json_path: Path to input JSON file containing segments
        work_dir: Working directory for output
        config: Processing configuration
        summary: Optional pre-generated summary for consistency
        
    Returns:
        Path to translated JSON file
    """
    logger.info(f"Translating subtitles from {json_path}")
    
    # Read segments from JSON file
    segments = read_json(str(json_path))
    logger.info(f"Loaded {len(segments)} segments from JSON")
    
    # Get target language from config
    target_lang = config.llm.translator.target_language
    logger.info(f"Target language: {target_lang}")
    
    # Translate segments using LLM with optional pre-generated summary
    translated_segments = await translate_with_llm(segments, target_lang, config, summary=summary)
    
    # Save translated segments to new JSON file
    translated_json_path = work_dir / "subtitles_translated.json"
    write_json(str(translated_json_path), translated_segments)
    
    logger.info(f"Translated subtitles saved to {translated_json_path}")
    return translated_json_path



