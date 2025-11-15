"""
Validation utilities for LLM processing of subtitle segments.

This module handles validation and alignment of processed segments to ensure
data integrity and consistency.
"""

from typing import List, Dict, Any, Optional, Tuple
from core.utils.logger import logger
from core.llm.utils.others import extract_json_with_regex

class SegmentCountMismatchError(Exception):
    """
    Raised when LLM returns different number of segments than expected.
    
    This is a retriable error - the LLM should be instructed to return
    the exact same number of segments it received.
    """
    pass


def validate_and_align_segments(
    original_batch: List[Dict[str, Any]],
    processed_segments: List[Dict[str, Any]]
) -> List[Dict[str, Any]]:
    """
    Validate and align processed segments with original batch.
    
    Ensures:
    1. Exact same segment count (raises error if mismatch for retry logic)
    2. Preserves original timestamps (start/end)
    3. Updates text from processed segments
    4. Handles empty/missing text gracefully
    
    Args:
        original_batch: Original segments with timestamps
        processed_segments: LLM-processed segments with updated text
    
    Returns:
        Aligned segments with original timestamps and processed text
    
    Raises:
        SegmentCountMismatchError: If segment counts don't match
    """
    # Validate segment count
    if len(processed_segments) != len(original_batch):
        error_msg = (
            f"⚠️  Segment count mismatch: expected {len(original_batch)}, "
            f"got {len(processed_segments)}. Will retry..."
        )
        logger.warning(error_msg)
        raise SegmentCountMismatchError(error_msg)
    
    # Align timestamps and text
    aligned_segments = []
    for i, (original, processed) in enumerate(zip(original_batch, processed_segments)):
        # Preserve original timing, use processed text
        aligned_segment = {
            "start": original["start"],
            "end": original["end"],
            "text": processed.get("text", original.get("text", "")).strip()
        }
        
        # Fallback to original if processed text is empty
        if not aligned_segment["text"]:
            logger.warning(f"Empty text in segment {i}, using original")
            aligned_segment["text"] = original.get("text", "")
        
        aligned_segments.append(aligned_segment)
    
    return aligned_segments


def validate_final_segment_count(
    processed_segments: List[Dict[str, Any]],
    original_segments: List[Dict[str, Any]]
) -> bool:
    """
    Validate that final processed segments match original count.
    
    Args:
        processed_segments: Final processed segments
        original_segments: Original segments
    
    Returns:
        True if counts match, False otherwise
    """
    if len(processed_segments) != len(original_segments):
        logger.error(
            f"CRITICAL: Final segment count mismatch! "
            f"Expected {len(original_segments)}, got {len(processed_segments)}. "
            f"This indicates a batching or processing error."
        )
        return False
    
    return True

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