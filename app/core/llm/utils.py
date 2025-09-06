from typing import Optional, Tuple, Dict, Any, List
import os
import json
import time
import re
from pathlib import Path
from models import ProcessingConfig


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
    max_summary_tokens: int = 512
) -> Tuple[Optional[str], Optional[str]]:
    """
    Generate a summary and title of transcript segments for consistency across LLM processing.
    
    Args:
        segments: List of subtitle segments with start, end, text fields
        config: Processing configuration containing LLM settings
        max_summary_tokens: Maximum tokens for the summary
        
    Returns:
        Tuple of (summary, title) - both None if generation fails
    """
    from openai import OpenAI
    from core.utils import logger

    api_key, base_url = resolve_llm_credentials(config)
    if not api_key:
        logger.warning(f"LLM backend '{getattr(config.llm, 'backend', 'groq')}' selected but API key is missing. Skipping summary generation.")
        return ""
        
    client = OpenAI(base_url=base_url, api_key=api_key)

    system = (
        "You will receive a transcript as JSON segments. Generate both a summary and title for the content. "
        "Focus on: key topics, terminology, proper nouns, speaker names, acronyms, numbers, and style preferences. "
        "Keep it factual. Do NOT invent details. Keep under the requested token budget. "
        "Transcript can be in any language. Respond in the same language as the transcript. "
        "IMPORTANT: Return ONLY a valid JSON object with this exact structure: "
        '{"summary": "detailed transcript summary here", "title": "concise video title here"}'
    )

    try:
        print(f"Generating transcript summary...")
        start = time.time()
        completion = client.chat.completions.create(
            model=config.llm.model,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": json.dumps(segments, ensure_ascii=False)},
            ],
            temperature=max(0.0, min(0.5, float(getattr(config.llm, "temperature", 0.2)))),
            max_tokens=max(128, int(max_summary_tokens)),
        )
        end = time.time()
        print(f"Summary generation completed in {end - start} seconds.")
        if getattr(completion, "choices", None):
            content = completion.choices[0].message.content or ""
            print(f"AI content generated: {type(content)}-{content}")
            
            # Validate and extract summary and title from JSON response
            summary, title = validate_ai_content_json(content)
            
            if summary and title:
                print(f"Summary extracted: {summary}")
                print(f"Title extracted: {title}")
                return summary, title
            else:
                print("Failed to extract valid summary and title from AI response")
                return None, None
        return None, None
    except Exception as e:  # pragma: no cover - network errors
        logger.error(f"Failed to generate transcript summary: {e}")
        return None, None


async def save_ai_content_to_backend(video_id: str, summary: str, title: str) -> bool:
    """
    Save AI-generated content (summary and title) to the backend database.
    
    Args:
        video_id: The video ID to associate the content with
        summary: The generated summary
        title: The generated title
        
    Returns:
        True if successful, False otherwise
    """
    import requests
    import os
    from core.utils import logger
    
    try:
        # Get backend URL from environment or use default
        node_api_url = os.environ.get('NODE_API_URL', 'http://localhost:4000')
        endpoint = f"{node_api_url}/api/video/{video_id}/ai-content"
        
        payload = {
            'summary': summary,
            'title': title
        }
        
        # Make POST request to backend
        response = requests.post(endpoint, json=payload, timeout=30)
        
        if response.status_code == 200:
            result = response.json()
            logger.info(f"Successfully saved AI content for video {video_id}: {result}")
            return True
        else:
            logger.error(f"Failed to save AI content for video {video_id}: {response.status_code} - {response.text}")
            return False
            
    except Exception as e:
        logger.error(f"Error saving AI content to backend: {e}")
        return False


async def generate_and_save_summary(json_path: str, work_dir: Path, config: ProcessingConfig, video_id: Optional[str] = None) -> Tuple[Optional[str], Optional[Path]]:
    """
    Generate transcript summary and title, save to file, and optionally save to backend database.

    Args:
        json_path: Path to the subtitles JSON file
        work_dir: Working directory for output
        config: Processing configuration
        video_id: Optional video ID for saving to backend database

    Returns:
        Tuple of (summary_content, summary_path) - both None if failed
    """
    from core.transcribe.utils import read_json

    try:
        # Read segments from JSON file
        segments = read_json(json_path)

        # Get summary parameters
        summary_max_tokens = getattr(config.llm, "summary_max_tokens", 512)

        # Generate summary and title
        summary, title = generate_transcript_summary(segments, config, summary_max_tokens)

        if summary and title:
            # Save summary to file (for backward compatibility)
            summary_path = work_dir / "summary.txt"
            with open(summary_path, 'w', encoding='utf-8') as f:
                f.write(summary)
            
            # Save title to separate file
            title_path = work_dir / "title.txt"
            with open(title_path, 'w', encoding='utf-8') as f:
                f.write(title)
            
            # Save to backend database if video_id is provided
            if video_id:
                backend_success = await save_ai_content_to_backend(video_id, summary, title)
                if backend_success:
                    print(f"Successfully saved AI content to backend for video {video_id}")
                else:
                    print(f"Warning: Failed to save AI content to backend for video {video_id}")

            return summary, summary_path
        else:
            return None, None

    except Exception as e:
        print(f"Failed to generate and save summary: {e}")
        return None, None
