
from typing import Dict, Any, List, Optional
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

from core.utils.logger import logger
from core.llm.base import process_segments_with_summary
from core.transcribe.utils import read_json, write_json
from models import ProcessingConfig


def get_translation_system_prompt(target_lang: str, subtitle_language: Optional[str] = None, title: Optional[str] = None, description: Optional[str] = None) -> str:
    """Generate system prompt for translation with summary context."""
    logger.info(f"Translation system prompt: {target_lang}")
    source_lang_context = ""
    if subtitle_language:
        source_lang_context = f"\n\nSOURCE LANGUAGE: The transcript is in {subtitle_language}. Translate from {subtitle_language} to {target_lang}."
    
    title_description_context = ""
    if title and title.strip():
        title_description_context += f"\n\nVideo Title: {title.strip()}"
    if description and description.strip():
        title_description_context += f"\n\nVideo Description: {description.strip()}"
    if title_description_context:
        title_description_context += "\nUse this information to better understand the context and subject matter when translating the transcript."
    
    return (
        f"You are translating a transcript to {target_lang}. "
        f"Use the provided context summary to maintain consistency and accuracy."
        + source_lang_context + title_description_context + "\n\n"
        
        f"CRITICAL ALIGNMENT RULE:\n"
        f"⚠️  You MUST return EXACTLY the same number of segments as provided in the input.\n"
        f"⚠️  Each output segment MUST correspond 1-to-1 with each input segment.\n"
        f"⚠️  NEVER merge multiple segments into one.\n"
        f"⚠️  NEVER split one segment into multiple segments.\n"
        f"⚠️  NEVER skip or omit any segment.\n"
        f"⚠️  Translate each segment independently while maintaining context.\n\n"
        
        f"TRANSLATION REQUIREMENTS:\n"
        f"1. Translate the MEANING from source language to {target_lang}\n"
        f"2. DO NOT transliterate - translate actual meaning and concepts\n"
        f"3. Use the context summary to understand technical terms and proper nouns\n"
        f"4. Maintain consistency with terminology throughout the translation\n"
        f"5. Preserve natural flow and style appropriate for {target_lang}\n"
        f"6. Each segment should be a complete thought that fits its time window\n"
        f"7. Keep timestamps identical - only translate the 'text' field\n\n"
        
        f"CRITICAL RULES:\n"
        f"- NEVER alter timestamps (start/end values) - they must remain identical\n"
        f"- NEVER transliterate - always translate meaning\n"
        f"- Use summary context for consistent translation of technical terms\n"
        f"- Maintain the speaker's tone and style in {target_lang}\n"
        f"- Preserve proper nouns when appropriate (names, brands, etc.)\n"
        f"- Make sure never use romanization for any language (e.g., never write Urdu as 'Yeh aik misaal hai' - instead, always translate it in Urdu script: 'یہ ایک مثال ہے')\n"
        f"- If a segment's text is cut off mid-sentence, translate what's there without adding to it\n\n"
        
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
        f"Input: [{{\"start\": 0.0, \"end\": 2.0, \"text\": \"Hello everyone, welcome to\"}}]\n"
        f"Output ({target_lang}): {{\"segments\": [{{\"start\": 0.0, \"end\": 2.0, \"text\": \"<translation of 'Hello everyone, welcome to'>\"}}]}}\n\n"
        
        f"VALIDATION:\n"
        f"Before returning, verify:\n"
        f"✓ Output segment count = Input segment count\n"
        f"✓ All timestamps are preserved exactly\n"
        f"✓ No segments merged or split\n"
        f"✓ All text is properly translated to {target_lang} (no romanization)"
    )





async def translate_with_llm(
    segments: List[Dict[str, Any]],
    target_lang: str,
    config: ProcessingConfig,
    summary: Optional[str] = None,
    subtitle_language: Optional[str] = None,
    title: Optional[str] = None,
    description: Optional[str] = None
) -> List[Dict[str, Any]]:
    """
    Translate transcript segments using LLM with summary context.
    
    Args:
        segments: List of transcript segments to translate
        target_lang: Target language for translation
        config: Processing configuration
        summary: Pre-generated summary for context (if None, will generate one)
        subtitle_language: Optional source language of the subtitles
        title: Optional user-provided video title
        description: Optional user-provided video description
    
    Returns:
        Translated segments with preserved timestamps
    """
    if not segments:
        return []
    
    logger.info(f"Starting translation of {len(segments)} segments to {target_lang}")

    # Use the new simplified processing function
    system_prompt = get_translation_system_prompt(target_lang, subtitle_language, title, description)
    translated_segments = await process_segments_with_summary(
        segments=segments,
        config=config,
        system_prompt=system_prompt,
        summary=summary,
        subtitle_language=subtitle_language
    )
    
    logger.info(f"Translation completed for {len(translated_segments)} segments")
    return translated_segments


async def translate_subtitles_with_llm(
    json_path: Path, 
    work_dir: Path, 
    config: ProcessingConfig, 
    summary: Optional[str] = None,
    subtitle_language: Optional[str] = None,
    title: Optional[str] = None,
    description: Optional[str] = None
) -> Path:
    """
    Translate subtitles from JSON file and save translated version.
    
    Args:
        json_path: Path to input JSON file containing segments
        work_dir: Working directory for output
        config: Processing configuration
        summary: Optional pre-generated summary for consistency
        subtitle_language: Optional source language of the subtitles
        title: Optional user-provided video title
        description: Optional user-provided video description
        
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
    translated_segments = await translate_with_llm(segments, target_lang, config, summary=summary, subtitle_language=subtitle_language, title=title, description=description)
    
    # Save translated segments to new JSON file
    translated_json_path = work_dir / "subtitles_translated.json"
    write_json(str(translated_json_path), translated_segments)
    
    logger.info(f"Translated subtitles saved to {translated_json_path}")
    return translated_json_path



