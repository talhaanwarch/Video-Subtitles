from typing import Optional, Tuple, Dict, Any, List
import os
import json
import time
import re
import httpx
from core.utils.logger import logger
from models import ProcessingConfig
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



