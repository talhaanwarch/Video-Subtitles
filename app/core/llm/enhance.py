"""LLM-based subtitle enhancement module.

This module provides functionality to enhance transcript quality using Large Language
Models. It fixes common ASR errors, improves grammar and punctuation, maintains
consistency, and handles multilingual content including Urdu script corrections.
"""

from typing import Dict, Any, List, Optional, Tuple
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()



from core.utils import logger
from core.llm.base import process_batched_with_llm
from core.transcribe.utils import read_json, write_json
from models import ProcessingConfig



def get_param_or_config(args_value, config_obj, config_attr, default_value, param_type=int):
    """Get parameter value preferring args over config, with fallback to default.
    
    Utility function to resolve parameter values from multiple sources with
    a priority order: explicit args > config object > default value.
    
    Args:
        args_value: Explicitly provided argument value (can be None).
        config_obj: Configuration object to check for attribute.
        config_attr (str): Attribute name to look for in config object.
        default_value: Fallback value if neither args nor config provide value.
        param_type: Type conversion function (int, float, str, etc.).
            Defaults to int.
    
    Returns:
        Resolved parameter value converted to specified type.
    
    Example:
        >>> config = Config(batch_size=100)
        >>> batch_size = get_param_or_config(None, config, 'batch_size', 50)
        >>> print(batch_size)  # 100 (from config)
    """
    if args_value is not None:
        return param_type(args_value)
    return param_type(getattr(config_obj, config_attr, default_value))




SYSTEM_PROMPT = (
    "You will receive a JSON array of segments with fields: start, end, text. "
    "Your task is to improve the transcript by considering the full context across all segments.\n\n"
    "ENHANCEMENT GUIDELINES:\n"
    "1. CONTEXT AWARENESS: Read through all segments first to understand the overall topic, speaker style, and content flow before making changes\n"
    "2. CONSISTENCY: Maintain consistent terminology, names, and technical terms throughout the entire transcript\n"
    "3. COHERENCE: Ensure sentences flow naturally across segment boundaries, fixing awkward breaks while preserving timing\n"
    "4. ACCURACY: Fix spelling, grammar, punctuation, and obvious ASR errors (like 'hear' vs 'here', number recognition)\n"
    "5. FORMATTING: Apply proper capitalization, punctuation, and sentence structure\n"
    "6. PRESERVATION: Keep the same number of segments with identical timing boundaries (start/end values)\n"
    "7. MEANING: Never change the speaker's intended meaning or add information not present in the audio\n"
    "8. CONFIDENCE: Only fix wrong word transcriptions when you're highly confident based on context - when in doubt, preserve the original\n\n"
    "SPECIFIC IMPROVEMENTS:\n"
    "- Fix common ASR mistakes: 'their/there/they're', 'to/too/two', 'your/you're', etc.\n"
    "- Correct homophones based on context (e.g., 'right' vs 'write', 'no' vs 'know')\n"
    "- Fix obviously wrong word transcriptions when you're fully confident based on context\n"
    "- Replace nonsensical words or phrases with contextually appropriate alternatives\n"
    "- Correct misheard technical terms, proper nouns, and domain-specific vocabulary\n"
    "- Fix grammatically impossible constructions (e.g., 'I are going' → 'I am going')\n"
    "- Resolve ambiguous transcriptions using surrounding context for clarity\n"
    "- Fix run-on sentences or fragment sentences appropriately\n"
    "- Ensure proper names and technical terms are spelled consistently\n"
    "- Add appropriate punctuation for clarity\n"
    "- Maintain speaker's natural speech patterns and style\n\n"
    "URDU SCRIPT CORRECTIONS:\n"
    "- Fix obvious Urdu script errors and character mistakes\n"
    "- Correct common Urdu phrases that were mistranscribed:\n"
    "  • 'فگر مک کرنا' → 'فکر مت کرنا' (don't worry)\n"
    "  • 'ليکن' → 'لیکن' (but - correct ya character)\n"
    "  • 'هے' → 'ہے' (is - correct heh character)\n"
    "- Fix incorrect Arabic ya (ي) with correct Urdu ya (ی)\n"
    "- Fix incorrect Arabic heh (ه) with correct Urdu heh (ہ)\n"
    "- Ensure proper Urdu diacritics and character forms\n"
    "- Maintain consistency in Urdu script throughout\n"
    "- Fix grammatically incorrect Urdu constructions\n\n"
    "Return a JSON object with a single key 'segments' mapping to the improved array. "
    "Do not include any prose, explanation, or markdown—return JSON only.\n\n"
    "Example input:\n"
    "[\n"
    '  {"start": 0.0, "end": 1.2, "text": "hello everbody welcome 2 the show"},\n'
    '  {"start": 1.2, "end": 2.6, "text": "im your host john and today"},\n'
    '  {"start": 2.6, "end": 4.0, "text": "where talking about machine learning"},\n'
    '  {"start": 4.0, "end": 5.5, "text": "its a facinating feel that has many applications"}\n'
    "]\n\n"
    "Example output:\n"
    "{\n"
    '  "segments": [\n'
    '    {"start": 0.0, "end": 1.2, "text": "Hello everybody, welcome to the show."},\n'
    '    {"start": 1.2, "end": 2.6, "text": "I\'m your host John, and today"},\n'
    '    {"start": 2.6, "end": 4.0, "text": "we\'re talking about machine learning."},\n'
    '    {"start": 4.0, "end": 5.5, "text": "It\'s a fascinating field that has many applications."}\n'
    "  ]\n"
    "}"
)




def enhance_batched_with_llm(
    segments: List[Dict[str, Any]],
    config: ProcessingConfig,
    *, # keyword-only parameters
    batch_token_limit: int = 1000,
    workers: int = 4,
    summary_max_tokens: int = 512,
    pre_generated_summary: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Enhance long transcripts using batched LLM processing.
    
    Improves transcript quality by fixing ASR errors, grammar, punctuation,
    and maintaining consistency across segments. Handles large transcripts
    by processing in parallel batches while preserving timing information.
    
    Args:
        segments (List[Dict[str, Any]]): List of transcript segments with
            'start', 'end', and 'text' fields.
        config (ProcessingConfig): Configuration with LLM settings and API credentials.
        batch_token_limit (int): Maximum tokens per batch for processing.
            Defaults to 1000.
        workers (int): Number of parallel worker threads. Defaults to 4.
        summary_max_tokens (int): Maximum tokens for context summary.
            Defaults to 512.
        pre_generated_summary (Optional[str]): Existing summary to use for
            consistency instead of generating new one. Defaults to None.
    
    Returns:
        List[Dict[str, Any]]: Enhanced segments with improved text while
            preserving original timing information.
    
    Example:
        >>> segments = [{"start": 0.0, "end": 1.0, "text": "hello everbody"}]
        >>> config = ProcessingConfig()
        >>> enhanced = enhance_batched_with_llm(segments, config)
        >>> print(enhanced[0]["text"])  # "Hello everybody."
    """
    def _build_system_prompt(_summary: Optional[str]) -> str:
        # Summary is provided separately as a system message by the processor.
        return SYSTEM_PROMPT

    # Use unified llm defaults when values are not explicitly provided
    effective_batch = get_param_or_config(batch_token_limit, config.llm, "batch_token_limit", 1000)
    effective_workers = get_param_or_config(workers, config.llm, "workers", 4)
    effective_summary = get_param_or_config(summary_max_tokens, config.llm, "summary_max_tokens", 512)
    effective_temp = float(getattr(config.llm, "temperature", 0.2))
    logger.info(f"Enhancing with effective batch token limit: {effective_batch}, workers: {effective_workers}, summary max tokens: {effective_summary}, temperature: {effective_temp}")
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

def enhance_with_llm(segments: List[Dict[str, Any]], config: ProcessingConfig, pre_generated_summary: Optional[str] = None) -> List[Dict[str, Any]]:
    """Enhance transcript segments using LLM with default settings.
    
    Backward compatibility wrapper for enhance_batched_with_llm using
    default processing parameters from configuration.
    
    Args:
        segments (List[Dict[str, Any]]): Transcript segments to enhance.
        config (ProcessingConfig): Processing configuration.
        pre_generated_summary (Optional[str]): Optional summary for consistency.
            Defaults to None.
    
    Returns:
        List[Dict[str, Any]]: Enhanced transcript segments.
    
    Example:
        >>> segments = read_transcript("transcript.json")
        >>> enhanced = enhance_with_llm(segments, config)
    """
    return enhance_batched_with_llm(segments, config, pre_generated_summary=pre_generated_summary)


async def enhance_subtitles_from_json(json_path: Path, work_dir: Path, config: ProcessingConfig, summary: Optional[str] = None) -> Path:
    """Enhance subtitles from JSON file and save enhanced version.
    
    Reads transcript segments from a JSON file, enhances them using LLM,
    and saves the improved version to a new file. Preserves original timing
    while improving text quality.
    
    Args:
        json_path (Path): Path to input JSON file containing transcript segments.
        work_dir (Path): Working directory where enhanced file will be saved.
        config (ProcessingConfig): Processing configuration with LLM settings.
        summary (Optional[str]): Pre-generated summary for maintaining consistency
            across batches. If None, generates new summary. Defaults to None.
        
    Returns:
        Path: Path to the enhanced JSON file (subtitles_enhanced.json in work_dir).
    
    Raises:
        FileNotFoundError: If input JSON file doesn't exist.
        Exception: If enhancement process fails or file writing fails.
    
    Example:
        >>> import asyncio
        >>> from pathlib import Path
        >>> 
        >>> async def main():
        ...     enhanced_path = await enhance_subtitles_from_json(
        ...         Path("original_subtitles.json"),
        ...         Path("/tmp/work"),
        ...         processing_config
        ...     )
        ...     print(f"Enhanced subtitles saved to: {enhanced_path}")
        >>> 
        >>> asyncio.run(main())
    """
    # Read segments from JSON file
    segments = read_json(str(json_path))
    
    # Enhance segments using LLM with optional pre-generated summary
    enhanced_segments = enhance_with_llm(segments, config, pre_generated_summary=summary)
    
    # Save enhanced segments to new JSON file
    enhanced_json_path = work_dir / "subtitles_enhanced.json"
    write_json(str(enhanced_json_path), enhanced_segments)
    
    return enhanced_json_path

