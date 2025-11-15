from typing import Optional, Tuple, Dict, Any, List
import os
import aiofiles
import json
import time
import re
from openai import OpenAI
import httpx
from core.utils.logger import logger
from pathlib import Path
from models import ProcessingConfig
from core.transcribe.utils import read_json
from dotenv import load_dotenv

load_dotenv()


def resolve_llm_credentials(config: ProcessingConfig) -> Tuple[Optional[str], Optional[str]]:
    """Resolve API key and base_url for the configured LLM backend.

    Returns (api_key, base_url). base_url may be None/empty for OpenAI.
    """
    backend = getattr(config.llm, "backend", None)
    # Prefer config values, then environment
    if backend == "groq":
        api_key = config.api.groq_api_key or os.environ.get("GROQ_API_KEY")
        base_url =  "https://api.groq.com/openai/v1"
        return api_key, base_url
    elif backend == "openrouter":
        api_key = config.api.openrouter_api_key or os.environ.get("OPENROUTER_API_KEY")
        base_url = "https://openrouter.ai/api/v1"
        return api_key, base_url
    elif backend == "openai":
        api_key = config.api.openai_api_key or os.environ.get("OPENAI_API_KEY")
        base_url = "https://api.openai.com/v1"
        return api_key, base_url


def extract_json_with_regex(input_str: str) -> Dict[str, Any]:
    """
    Extract JSON content from a string by finding everything between the first
    and the last curly brackets and parse it into a Python dictionary.

    Args:
        input_str: The input string containing JSON data, possibly wrapped
                   with Markdown code fences or other text.

    Returns:
        The parsed JSON as a Python dictionary.

    Raises:
        ValueError: If no JSON object is found or if the JSON is invalid.
    """
    pattern = r"\{.*\}"
    match = re.search(pattern, input_str or "", re.DOTALL)

    if not match:
        raise ValueError(f"No JSON object found in the input string /n {input_str}")

    json_str = match.group()

    try:
        return json.loads(json_str)
    except json.JSONDecodeError:
        try:
            fixed_json_str = re.sub(r"'([^']*)':", r'"\1":', json_str)
            fixed_json_str = re.sub(r":\s*'([^']*)'", r': "\1"', fixed_json_str)
            fixed_json_str = re.sub(r",\s*'([^']*)'", r', "\1"', fixed_json_str)
            fixed_json_str = re.sub(r"\[\s*'([^']*)'", r'["\1"', fixed_json_str)
            return json.loads(fixed_json_str)
        except json.JSONDecodeError as e2:
            raise ValueError(f"Invalid JSON {json_str}. Failed to fix. Error: {e2}")


def validate_ai_content_json(content: str) -> Tuple[Optional[str], Optional[str]]:
    """
    Validate and extract summary and title from AI-generated JSON content.

    Args:
        content: JSON string from LLM response

    Returns:
        Tuple of (summary, title) or (None, None) if validation fails
    """
    try:
        data = extract_json_with_regex(content)
    except ValueError:
        return None, None

    if not isinstance(data, dict):
        return None, None

    summary_value = data.get("summary", "")
    title_value = data.get("title", "")

    summary = str(summary_value).strip() if summary_value is not None else ""
    title = str(title_value).strip() if title_value is not None else ""

    if summary and title:
        return summary, title

    return None, None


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

    # Build system prompt with optional context
    system_base = (
        "You are creating a comprehensive summary of a transcript for context in subsequent processing. "
        "Your summary will be used to help maintain consistency during enhancement and translation tasks. "
        "\n\nFocus on:\n"
        "- Main topics and themes discussed\n"
        "- Key terminology, technical terms, and domain-specific language\n"
        "- Proper nouns (names, places, organizations, products)\n"
        "- Speaker style and tone (formal/informal, academic/casual)\n"
        "- Important numbers, dates, or statistics mentioned\n"
        "- Context clues that would help with ambiguous words or phrases\n"
        "- Overall subject matter and purpose of the content\n"
        "\nKeep the summary factual and comprehensive but concise. "
        "Do not add information not present in the transcript. "
        f"Write in the same language as the transcript ie {subtitle_language}."
    )
    
    # Add user-provided title and description as context
    if title and title.strip():
        system_base += (
            f"\n\nVideo Title: {title.strip()}\n"
            "Use this title to understand the intended subject matter and align your summary accordingly."
        )
    
    if description and description.strip():
        system_base += (
            f"\n\nVideo Description: {description.strip()}\n"
            "Use this description to better understand the context and purpose of the content."
        )
    
    # Add context if provided by user
    user_context = getattr(config.llm, 'context', None)
    if user_context and user_context.strip():
        system_base += (
            f"\n\nAdditional context provided by the user: {user_context.strip()}\n"
            "Use this context to generate more accurate and relevant summaries and titles."
        )
    
    system = system_base + (
        "\n\nIMPORTANT: Return ONLY a valid JSON object with this exact structure: "
        '{"summary": "detailed transcript summary here", "title": "concise video title here"}'
    )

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


async def save_ai_content_to_backend(video_id: str, summary: str, title: str, subtitles_text: str) -> bool:
    """
    Save AI-generated content (summary and title) to the backend database.
    
    Args:
        video_id: The video ID to associate the content with
        summary: The generated summary
        title: The generated title
        
    Returns:
        True if successful, False otherwise
    """

    
    try:
        # Get backend URL from environment or use default
        node_api_url = os.environ.get('NODE_API_URL', 'http://localhost:4000')
        endpoint = f"{node_api_url}/api/video/{video_id}/ai-content"
        headers = {'X-Internal-API-Key': os.environ.get('INTERNAL_API_KEY')}
        payload = {
            'summary': summary,
            'title': title,
            'subtitlesText': subtitles_text
        }
        
        # Make POST request to backend
        timeout = httpx.Timeout(300.0, connect=60.0)
        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.post(endpoint, json=payload, headers=headers)
        
            if response.status_code == 200:
                result = response.json()
                return True
            else:
                logger.error(f"Failed to save AI content for video {video_id}: {response.status_code} - {response.text}")
                return False
            
    except Exception as e:
        logger.error(f"Error saving AI content to backend: {e}")
        return False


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
