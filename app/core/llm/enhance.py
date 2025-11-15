
from typing import Dict, Any, List, Optional
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

from core.utils.logger import logger
from core.llm.base import process_segments_with_summary
from core.transcribe.utils import read_json, write_json
from models import ProcessingConfig


def get_enhanced_system_prompt(subtitle_language: Optional[str] = None, title: Optional[str] = None, description: Optional[str] = None) -> str:
    """Generate system prompt for transcript enhancement with summary context."""
    language_context = ""
    if subtitle_language:
        language_context = f"\n\nSOURCE LANGUAGE: The transcript is in {subtitle_language}. Ensure all enhancements maintain the original language and script."
    
    title_description_context = ""
    if title and title.strip():
        title_description_context += f"\n\nVideo Title: {title.strip()}"
    if description and description.strip():
        title_description_context += f"\n\nVideo Description: {description.strip()}"
    if title_description_context:
        title_description_context += "\nUse this information to better understand the context and subject matter when enhancing the transcript."
    
    return (
        "You are enhancing a transcript by fixing errors and improving readability. "
        "Use the provided context summary to maintain consistency across the transcript."
        + language_context + title_description_context + "\n\n"
        
        "CRITICAL ALIGNMENT RULE:\n"
        "⚠️  You MUST return EXACTLY the same number of segments as provided in the input.\n"
        "⚠️  Each output segment MUST correspond 1-to-1 with each input segment.\n"
        "⚠️  NEVER merge multiple segments into one.\n"
        "⚠️  NEVER split one segment into multiple segments.\n"
        "⚠️  NEVER skip or omit any segment.\n"
        "⚠️  Enhance each segment independently while maintaining context.\n\n"
        
        "ENHANCEMENT TASKS:\n"
        "1. Fix ASR (Automatic Speech Recognition) errors and typos\n"
        "2. Correct grammar, punctuation, and capitalization\n"
        "3. Resolve homophones using context (their/there, to/too, etc.)\n"
        "4. Fix technical terms and proper nouns based on the summary context\n"
        "5. Ensure consistency with names, terminology from the summary\n"
        "6. Make minor improvements for natural flow and readability\n"
        "7. Keep timestamps identical - only enhance the 'text' field\n\n"
        
        "CRITICAL RULES:\n"
        "- NEVER alter timestamps (start/end values) - they must remain identical\n"
        "- NEVER change the speaker's intended meaning\n"
        "- NEVER add information not present in the original\n"
        "- Use the context summary to resolve ambiguous terms consistently\n"
        "- Only make changes you're confident about based on context\n"
        "- Preserve the speaker's natural style and tone\n"
        "- If a segment's text is cut off mid-sentence, enhance what's there without adding to it\n\n"
        
        "SPECIFIC IMPROVEMENTS:\n"
        "- Common ASR errors: 'their/there/they're', 'to/too/two', 'your/you're'\n"
        "- Homophones: 'right/write', 'no/know', 'here/hear'\n"
        "- Technical terms: Use summary context for proper spelling\n"
        "- Proper nouns: Ensure consistent spelling throughout\n"
        "- Grammar: Fix obvious errors like 'I are' → 'I am'\n"
        "- Punctuation: Add appropriate punctuation for clarity\n\n"
        
        "MULTILINGUAL SUPPORT:\n"
        "For Urdu text:\n"
        "- Fix character errors: Arabic ya (ي) → Urdu ya (ی)\n"
        "- Fix character errors: Arabic heh (ه) → Urdu heh (ہ)\n"
        "- Common fixes: 'فگر مک کرنا' → 'فکر مت کرنا'\n"
        "- Common fixes: 'ليکن' → 'لیکن', 'هے' → 'ہے'\n"
        "- Maintain proper Urdu grammar and diacritics\n\n"
        
        "OUTPUT FORMAT:\n"
        "Return a JSON object with 'segments' key containing the enhanced array.\n"
        "Each segment must have: start, end, text fields.\n"
        "Do not include explanations or markdown - JSON only.\n\n"
        
        "Example:\n"
        "Input: [{\"start\": 0.0, \"end\": 2.0, \"text\": \"hello everbody its grate to be hear\"}]\n"
        "Output: {\"segments\": [{\"start\": 0.0, \"end\": 2.0, \"text\": \"Hello everybody, it's great to be here.\"}]}\n\n"
        
        "VALIDATION:\n"
        "Before returning, verify:\n"
        "✓ Output segment count = Input segment count\n"
        "✓ All timestamps are preserved exactly\n"
        "✓ No segments merged or split\n"
        "✓ All text is properly enhanced"
    )




async def enhance_with_llm(
    segments: List[Dict[str, Any]],
    config: ProcessingConfig,
    summary: Optional[str] = None,
    subtitle_language: Optional[str] = None,
    title: Optional[str] = None,
    description: Optional[str] = None
) -> List[Dict[str, Any]]:
    """
    Enhance transcript segments using LLM with summary context.
    
    Args:
        segments: List of transcript segments to enhance
        config: Processing configuration
        summary: Pre-generated summary for context (if None, will generate one)
        subtitle_language: Optional source language of the subtitles
        title: Optional user-provided video title
        description: Optional user-provided video description
    
    Returns:
        Enhanced segments with preserved timestamps
    """
    if not segments:
        return []
    
    logger.info(f"Starting enhancement of {len(segments)} segments")
    
    # Use the new simplified processing function
    system_prompt = get_enhanced_system_prompt(subtitle_language, title, description)
    enhanced_segments = await process_segments_with_summary(
        segments=segments,
        config=config,
        system_prompt=system_prompt,
        summary=summary,
        subtitle_language=subtitle_language
    )
    
    logger.info(f"Enhancement completed for {len(enhanced_segments)} segments")
    return enhanced_segments



async def enhance_subtitles_with_llm(
    json_path: Path, 
    work_dir: Path, 
    config: ProcessingConfig, 
    summary: Optional[str] = None,
    subtitle_language: Optional[str] = None,
    title: Optional[str] = None,
    description: Optional[str] = None
) -> Path:
    """
    Enhance subtitles from JSON file and save enhanced version.
    
    Args:
        json_path: Path to input JSON file containing segments
        work_dir: Working directory for output
        config: Processing configuration
        summary: Optional pre-generated summary for consistency
        subtitle_language: Optional source language of the subtitles
        title: Optional user-provided video title
        description: Optional user-provided video description
        
    Returns:
        Path to enhanced JSON file
    """
    logger.info(f"Enhancing subtitles from {json_path}")
    
    # Read segments from JSON file
    segments = read_json(str(json_path))
    logger.info(f"Loaded {len(segments)} segments from JSON")
    
    # Enhance segments using LLM with optional pre-generated summary
    enhanced_segments = await enhance_with_llm(segments, config, summary=summary, subtitle_language=subtitle_language, title=title, description=description)
    
    # Save enhanced segments to new JSON file
    enhanced_json_path = work_dir / "subtitles_enhanced.json"
    write_json(str(enhanced_json_path), enhanced_segments)
    
    logger.info(f"Enhanced subtitles saved to {enhanced_json_path}")
    return enhanced_json_path

