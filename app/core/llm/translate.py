
from typing import Dict, Any, List, Optional
from dotenv import load_dotenv

load_dotenv()


from core.utils import logger
from core.llm.base import process_batched_with_llm
from models import ProcessingConfig


def get_param_or_config(args_value, config_obj, config_attr, default_value, param_type=int):
    """Get parameter value preferring args over config, with fallback to default."""
    if args_value is not None:
        return param_type(args_value)
    return param_type(getattr(config_obj, config_attr, default_value))

def get_translation_system_prompt(target_lang: str) -> str:
    """Generate system prompt for translation"""
    return (
        f"You will receive a JSON array of subtitle segments with fields: start, end, text. "
        f"Translate the text content to {target_lang} while preserving the exact timing boundaries. "
        f"Keep the same number of segments and maintain natural flow for subtitles. "
        f"Return a JSON object with a single key 'segments' mapping to the translated array. "
        f"Do not include any prose, explanation, or markdown—return JSON only.\n\n"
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





def translate_batched_with_llm(
    segments: List[Dict[str, Any]],
    target_lang: str,
    config: ProcessingConfig,
    *, # keyword-only parameters
    batch_token_limit: int = 1000,
    workers: int = 4,
    summary_max_tokens: int = 512,
) -> List[Dict[str, Any]]:
    """Translate segments using shared batched processor with global summary."""

    def _build_system_prompt(_summary: str) -> str:
        return get_translation_system_prompt(target_lang)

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
    )


def translate_with_llm(segments: List[Dict[str, Any]], target_lang: str, config: ProcessingConfig) -> List[Dict[str, Any]]:
    """Backward-compatible wrapper that translates segments using batched processing by default."""
    # Use unified config defaults
    return translate_batched_with_llm(
        segments,
        target_lang,
        config,
    )



