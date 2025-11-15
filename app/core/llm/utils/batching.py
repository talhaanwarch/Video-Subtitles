"""
Utility functions for token counting and segment batching.

This module handles the segmentation of subtitle batches based on token limits
to ensure efficient LLM API calls.
"""

from typing import List, Dict, Any
import tiktoken


def num_tokens_from_string(string: str, encoding_name: str = "cl100k_base") -> int:
    """
    Estimate token count for a string using tiktoken.
    
    Args:
        string: The text to count tokens for
        encoding_name: The encoding to use (default: cl100k_base for GPT-3.5/4)
    
    Returns:
        Number of tokens in the string
    """
    encoding = tiktoken.get_encoding(encoding_name)
    return len(encoding.encode(string))


def split_segments_by_token_limit(
    segments: List[Dict[str, Any]], 
    max_tokens: int,
    buffer_tokens: int = 10
) -> List[List[Dict[str, Any]]]:
    """
    Split segments into batches on segment boundaries based on token count.
    
    This ensures that we don't exceed the token limit for LLM API calls
    while keeping segments intact (not splitting them mid-text).
    
    Args:
        segments: List of subtitle segments to batch
        max_tokens: Maximum tokens per batch
        buffer_tokens: Extra tokens to account for JSON structure overhead
    
    Returns:
        List of segment batches, where each batch respects the token limit
    
    Examples:
        >>> segments = [
        ...     {"text": "Hello world", "start": 0.0, "end": 1.0},
        ...     {"text": "How are you?", "start": 1.0, "end": 2.0}
        ... ]
        >>> batches = split_segments_by_token_limit(segments, max_tokens=100)
        >>> len(batches)
        1
    """
    if not segments:
        return []
    
    batches = []
    current_batch = []
    current_tokens = 0
    
    for segment in segments:
        segment_text = segment.get("text", "")
        segment_tokens = num_tokens_from_string(segment_text) + buffer_tokens
        
        # First segment in batch always gets added
        if not current_batch:
            current_batch = [segment]
            current_tokens = segment_tokens
            continue
        
        # Start new batch if adding this segment would exceed limit
        if current_tokens + segment_tokens > max_tokens:
            batches.append(current_batch)
            current_batch = [segment]
            current_tokens = segment_tokens
        else:
            current_batch.append(segment)
            current_tokens += segment_tokens
    
    # Add the final batch
    if current_batch:
        batches.append(current_batch)
    
    return batches

