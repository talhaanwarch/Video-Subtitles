"""
Langfuse tracing utilities for video processing.

This module provides utilities to create deterministic trace IDs from video IDs
and manage Langfuse tracing context for grouping all operations related to a video
under a single trace.
"""

from typing import Optional
from langfuse import Langfuse
from core.utils.logger import logger


def get_trace_id(video_id: str) -> str:
    """
    Generate a deterministic trace ID from a video ID.
    
    This ensures that all operations for the same video_id are grouped
    under the same trace in Langfuse, even across multiple runs.
    
    Args:
        video_id: The video ID to generate a trace ID for
        
    Returns:
        A deterministic trace ID string
    """
    try:
        trace_id = Langfuse.create_trace_id(seed=video_id)
        logger.debug(f"Generated trace_id for video_id {video_id}: {trace_id}")
        return trace_id
    except Exception as e:
        logger.warning(f"Failed to generate trace_id for video_id {video_id}: {e}")
        # Fallback to a simple deterministic ID
        return f"trace_{video_id}"

