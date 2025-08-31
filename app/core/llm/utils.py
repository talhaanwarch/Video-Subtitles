from typing import  Optional, Tuple, Dict, Any, List
import os
import json
import time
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


def generate_transcript_summary(
    segments: List[Dict[str, Any]], 
    config: ProcessingConfig, 
    max_summary_tokens: int = 512
) -> str:
    """
    Generate a summary of transcript segments for consistency across LLM processing.
    
    Args:
        segments: List of subtitle segments with start, end, text fields
        config: Processing configuration containing LLM settings
        max_summary_tokens: Maximum tokens for the summary
        
    Returns:
        Summary text string, empty string if generation fails
    """
    from openai import OpenAI
    from core.utils import logger

    api_key, base_url = resolve_llm_credentials(config)
    if not api_key:
        logger.warning(f"LLM backend '{getattr(config.llm, 'backend', 'groq')}' selected but API key is missing. Skipping summary generation.")
        return ""
        
    client = OpenAI(base_url=base_url, api_key=api_key)

    system = (
        "You will receive a transcript as JSON segments. Summarize the entire transcript succinctly. "
        "Focus on: key topics, terminology, proper nouns, speaker names, acronyms, numbers, and style preferences. "
        "Keep it factual. Do NOT invent details. Keep under the requested token budget. Return plain text only."
        "Transcript can be in any language. Summarize it in the same language as the transcript."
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
            summary = completion.choices[0].message.content or ""
            print(f"Summary generated: {summary}")
            return summary
        return ""
    except Exception as e:  # pragma: no cover - network errors
        logger.error(f"Failed to generate transcript summary: {e}")
        return ""
