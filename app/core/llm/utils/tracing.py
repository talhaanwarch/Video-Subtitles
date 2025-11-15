"""
Tracing utilities for video processing.

This module provides utilities to create deterministic trace IDs from video IDs.
Note: Tracing functionality has been removed, but this module is kept for backward
compatibility with code that still passes trace_id parameters.
"""

from core.utils.logger import logger


def get_trace_id(video_id: str) -> str:
    """
    Generate a deterministic trace ID from a video ID.
    
    This function is kept for backward compatibility but no longer performs
    any tracing operations.
    
    Args:
        video_id: The video ID to generate a trace ID for
        
    Returns:
        A simple deterministic trace ID string
    """
    # Simple deterministic ID generation without Langfuse
    return f"trace_{video_id}"

