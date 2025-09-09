
from typing import Dict, Any, List, Optional
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()


from core.utils import logger
from core.llm.base import process_batched_with_llm
from core.transcribe.utils import read_json, write_json
from models import ProcessingConfig


def get_param_or_config(args_value, config_obj, config_attr, default_value, param_type=int):
    """Get parameter value preferring args over config, with fallback to default."""
    if args_value is not None:
        return param_type(args_value)
    return param_type(getattr(config_obj, config_attr, default_value))

def get_translation_system_prompt(target_lang: str, user_context: Optional[str] = None) -> str:
    """Generate system prompt for translation with optional user context"""
    base_prompt = (
        f"You will receive a JSON array of subtitle segments with fields: start, end, text. "
        f"Translate the text content to {target_lang} while preserving the exact timing boundaries. "
        f"Keep the same number of segments and maintain natural flow for subtitles. "
        f"Return a JSON object with a single key 'segments' mapping to the translated array. "
        f"Do not include any prose, explanation, or markdown—return JSON only.\n\n"
    )
    
    # Add user context if provided
    if user_context and user_context.strip():
        base_prompt += (
            f"ADDITIONAL CONTEXT PROVIDED BY USER:\n{user_context.strip()}\n"
            f"Use this context information to make more accurate translations. "
            f"Consider speaker names, background information, technical terms, "
            f"or other relevant details provided when translating.\n\n"
        )
    
    base_prompt += (
        f"Example input:\n"
        f"[\n"
        f"  {{\"start\": 0.0, \"end\": 1.2, \"text\": \"Hello everybody, welcome to the show.\"}},\n"
        f"  {{\"start\": 1.2, \"end\": 2.6, \"text\": \"I'm your host.\"}}\n"
        f"]\n\n"
        f"Example output (for Spanish):\n"
        f"{{\n"
        f"  \"segments\": [\n"
        f"    {{\"start\": 0.0, \"end\": 1.2, \"text\": \"Hola a todos, bienvenidos al programa.\"}},\n"
        f"    {{\"start\": 1.2, \"end\": 2.6, \"text\": \"Soy su anfitrión.\"}}\n"
        f"  ]\n"
        f"}}"
    )
    
    return base_prompt





def translate_batched_with_llm(
    segments: List[Dict[str, Any]],
    target_lang: str,
    config: ProcessingConfig,
    *, # keyword-only parameters
    batch_token_limit: int = 1000,
    workers: int = 4,
    summary_max_tokens: int = 512,
    pre_generated_summary: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Translate segments using shared batched processor with global summary."""

    def _build_system_prompt(_summary: str) -> str:
        user_context = getattr(config.llm, 'context', None)
        return get_translation_system_prompt(target_lang, user_context)

    effective_batch = get_param_or_config(batch_token_limit, config.llm, "batch_token_limit", 1000)
    effective_workers = get_param_or_config(workers, config.llm, "workers", 4)
    effective_summary = get_param_or_config(summary_max_tokens, config.llm, "summary_max_tokens", 512)
    effective_temp = float(getattr(config.llm, "temperature", 0.2))
    logger.info(f"Translating with effective batch token limit: {effective_batch}, workers: {effective_workers}, summary max tokens: {effective_summary}, temperature: {effective_temp}")
    return process_batched_with_llm(
        segments,
        config,
        build_system_prompt=_build_system_prompt,
        batch_token_limit=effective_batch,
        workers=effective_workers,
        summary_max_tokens=effective_summary,
        temperature=effective_temp,
        pre_generated_summary=pre_generated_summary,
    )


def translate_with_llm(segments: List[Dict[str, Any]], target_lang: str, config: ProcessingConfig) -> List[Dict[str, Any]]:
    """Backward-compatible wrapper that translates segments using batched processing by default."""
    # Use unified config defaults
    return translate_batched_with_llm(
        segments,
        target_lang,
        config,
    )


async def translate_subtitles_from_json(json_path: Path, work_dir: Path, config: ProcessingConfig, summary: Optional[str] = None) -> Path:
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
    # Read segments from JSON file
    segments = read_json(str(json_path))
    
    # Get target language from config
    target_lang = config.llm.translator.target_language
    
    # Translate segments using LLM with optional pre-generated summary
    translated_segments = translate_batched_with_llm(segments, target_lang, config, pre_generated_summary=summary)
    
    # Save translated segments to new JSON file
    translated_json_path = work_dir / "subtitles_translated.json"
    write_json(str(translated_json_path), translated_segments)
    
    return translated_json_path



