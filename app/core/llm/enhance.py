
from typing import Dict, Any, List, Optional
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

from core.utils.logger import logger
from core.llm.base import process_segments_with_summary
from core.llm.utils.langfuse_client import get_prompt
from core.transcribe.utils import read_json, write_json
from models import ProcessingConfig
from langfuse import observe
from core.llm.utils.tracing import get_trace_id




@observe(name="enhance_subtitles")
async def enhance_with_llm(
    segments: List[Dict[str, Any]],
    config: ProcessingConfig,
    summary: Optional[str] = None,
    subtitle_language: Optional[str] = None,
    title: Optional[str] = None,
    description: Optional[str] = None,
    langfuse_trace_id: Optional[str] = None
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
        langfuse_trace_id: Optional trace ID for Langfuse
    
    Returns:
        Enhanced segments with preserved timestamps
    """
    if not segments:
        return []
    
    return await _enhance_internal(segments, config, summary, subtitle_language, title, description, langfuse_trace_id)


async def _enhance_internal(
    segments: List[Dict[str, Any]],
    config: ProcessingConfig,
    summary: Optional[str] = None,
    subtitle_language: Optional[str] = None,
    title: Optional[str] = None,
    description: Optional[str] = None,
    langfuse_trace_id: Optional[str] = None
) -> List[Dict[str, Any]]:
    """Internal implementation without decorator."""
    
    logger.info(f"Starting enhancement of {len(segments)} segments")
    
    # Fetch prompt from Langfuse
    variables = {
        "subtitle_language": subtitle_language or "",
        "summary": summary or "",
        "title": title or "",
        "description": description or ""
    }
    system_prompt = get_prompt("subtitle-enhancement", variables)
    
    enhanced_segments = await process_segments_with_summary(
        segments=segments,
        config=config,
        system_prompt=system_prompt,
        langfuse_trace_id=langfuse_trace_id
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
    description: Optional[str] = None,
    video_id: Optional[str] = None,
    langfuse_trace_id: Optional[str] = None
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
        video_id: Optional video ID for tracing purposes
        langfuse_trace_id: Optional trace ID for Langfuse (will be auto-generated from video_id if not provided)
        
    Returns:
        Path to enhanced JSON file
    """
    logger.info(f"Enhancing subtitles from {json_path}")
    
    # Read segments from JSON file
    segments = read_json(str(json_path))
    logger.info(f"Loaded {len(segments)} segments from JSON")
    
    # Generate trace_id if not provided
    if not langfuse_trace_id and video_id:
        langfuse_trace_id = get_trace_id(video_id)
    
    # Enhance segments using LLM with optional pre-generated summary
    enhanced_segments = await enhance_with_llm(segments, config, summary=summary, subtitle_language=subtitle_language, title=title, description=description, langfuse_trace_id=langfuse_trace_id)
    
    # Save enhanced segments to new JSON file
    enhanced_json_path = work_dir / "subtitles_enhanced.json"
    write_json(str(enhanced_json_path), enhanced_segments)
    
    logger.info(f"Enhanced subtitles saved to {enhanced_json_path}")
    return enhanced_json_path

