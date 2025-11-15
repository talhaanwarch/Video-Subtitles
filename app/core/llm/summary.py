import aiofiles
from openai import OpenAI
from core.transcribe.utils import read_json
from core.llm.utils.langfuse_client import get_prompt
from pathlib import Path
from models import ProcessingConfig
from typing import Optional, Tuple, Dict, Any, List
import json
from core.llm.utils.others import resolve_llm_credentials
from core.utils.logger import logger
from core.llm.utils.validation import validate_ai_content_json



def generate_transcript_summary(
    segments: List[Dict[str, Any]], 
    config: ProcessingConfig, 
    max_summary_tokens: int = 512,
    subtitle_language: Optional[str] = None,
    title: Optional[str] = None,
    description: Optional[str] = None
) -> Tuple[Optional[str], Optional[str]]:
    """
    Generate a summary and title of transcript segments for consistency across LLM processing.
    
    Args:
        segments: List of subtitle segments with start, end, text fields
        config: Processing configuration containing LLM settings
        max_summary_tokens: Maximum tokens for the summary
        subtitle_language: Optional source language of the subtitles
        title: Optional user-provided video title
        description: Optional user-provided video description
        
    Returns:
        Tuple of (summary, title) - both None if generation fails
    """
    

    api_key, base_url = resolve_llm_credentials(config)
    if not api_key:
        logger.warning(f"LLM backend '{getattr(config.llm, 'backend', 'groq')}' selected but API key is missing. Skipping summary generation.")
        return ""
        
    client = OpenAI(base_url=base_url, api_key=api_key)

    # Fetch prompt from Langfuse
    variables = {
        "subtitle_language": subtitle_language or "",
        "title": title or "",
        "description": description or "",
    }
    system = get_prompt("transcript-summary", variables)

    try:
        completion = client.chat.completions.create(
            model=config.llm.model,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": json.dumps(segments, ensure_ascii=False)},
            ],
            temperature=max(0.0, min(0.5, float(getattr(config.llm, "temperature", 0.2)))),
            max_tokens=max(128, int(max_summary_tokens)),
        )
        if getattr(completion, "choices", None):
            content = completion.choices[0].message.content or ""
            
            # Validate and extract summary and title from JSON response
            summary, title = validate_ai_content_json(content)
            
            if summary and title:
                return summary, title
            else:
                logger.warning("Failed to extract valid summary and title from AI response")
                return None, None
        return None, None
    except Exception as e:  # pragma: no cover - network errors
        logger.error(f"Failed to generate transcript summary: {e}")
        return None, None


async def generate_and_save_summary(json_path: str, work_dir: Path, config: ProcessingConfig, subtitle_language: Optional[str] = None, title: Optional[str] = None, description: Optional[str] = None) -> Tuple[Optional[str], Optional[str], Optional[Path]]:
    """
    Generate transcript summary and title, save to file, and optionally save to backend database.

    Args:
        json_path: Path to the subtitles JSON file
        work_dir: Working directory for output
        config: Processing configuration
        subtitle_language: Optional source language of the subtitles
        title: Optional user-provided video title
        description: Optional user-provided video description

    Returns:
        Tuple of (summary_content, title, summary_path) - all None if failed
    """
    if config.video.input_language:
        subtitle_language = config.video.input_language
    logger.info(f"Generating summary for subtitle language: {subtitle_language}")
    try:
        # Read segments from JSON file
        segments = read_json(json_path)

        # Get summary parameters
        summary_max_tokens = getattr(config.llm, "summary_max_tokens", 512)

        # Generate summary and title
        summary, title = generate_transcript_summary(segments, config, summary_max_tokens, subtitle_language, title, description)

        if summary and title:
            # Save summary to file (for backward compatibility)
            summary_path = work_dir / "summary.txt"
            async with aiofiles.open(summary_path, 'w', encoding='utf-8') as f:
                await f.write(summary)
            
            # Save title to separate file
            title_path = work_dir / "title.txt"
            async with aiofiles.open(title_path, 'w', encoding='utf-8') as f:
                await f.write(title)
            
            # Return summary, title, and path for later saving
            return summary, title, summary_path
        else:
            return None, None, None

    except Exception as e:
        logger.error(f"Failed to generate and save summary: {e}")
        return None, None, None