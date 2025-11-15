"""
TOON format utilities for encoding/decoding subtitle segments.

TOON (Token-Oriented Object Notation) is a compact format designed to reduce
token usage in LLM interactions. This module provides functions to convert
between Python data structures and TOON format.
"""

from typing import Dict, Any, List
import json
import toon_format as toon
from core.utils.logger import logger


def encode_segments_to_toon(segments: List[Dict[str, Any]]) -> str:
    """
    Convert a list of subtitle segments to TOON format using the toon library.
    
    Args:
        segments: List of dicts with 'start', 'end', 'text' keys
        
    Returns:
        TOON format string
        
    Example:
        Input: [{"start": 0.0, "end": 2.0, "text": "Hello"}]
        Output: TOON format string
    """
    try:
        # Use toon library's encode function directly
        toon_string = toon.encode(segments)
        logger.info(f"✅ Successfully encoded {len(segments)} segments to TOON format")
        return toon_string
    except Exception as e:
        logger.error(f"❌ Failed to encode segments to TOON: {e}")
        # Fallback to JSON if TOON encoding fails
        logger.warning("Falling back to JSON format")
        return json.dumps(segments, ensure_ascii=False)


def decode_toon_to_segments(toon_string: str) -> List[Dict[str, Any]]:
    """
    Parse TOON format string and extract subtitle segments using the toon library.
    
    Args:
        toon_string: TOON format string
        
    Returns:
        List of dicts with 'start', 'end', 'text' keys
        
    Raises:
        ValueError: If TOON format is invalid
    """
    try:
        # Decode TOON to Python object using toon library
        data = toon.decode(toon_string)
        
        # Handle different possible structures
        if isinstance(data, dict) and "segments" in data:
            segments = data["segments"]
        elif isinstance(data, list):
            segments = data
        else:
            # If it's a plain dict or other structure, try to work with it
            segments = data
        
        # Validate and normalize segments
        if not isinstance(segments, list):
            raise ValueError(f"Expected list of segments, got: {type(segments)}")
        
        result = []
        for seg in segments:
            if isinstance(seg, dict):
                result.append({
                    "start": float(seg.get("start", 0.0)),
                    "end": float(seg.get("end", 0.0)),
                    "text": str(seg.get("text", "")).strip()
                })
            else:
                raise ValueError(f"Invalid segment type: {type(seg)}")
        
        logger.info(f"✅ Successfully decoded TOON format: {len(result)} segments")
        return result
        
    except Exception as e:
        logger.error(f"❌ Failed to decode TOON format: {e}")
        raise ValueError(f"TOON decoding failed: {e}")


def parse_llm_response(response_content: str) -> Dict[str, Any]:
    """
    Parse LLM response, trying TOON format first, then falling back to JSON.
    
    Args:
        response_content: Raw response content from LLM
        
    Returns:
        Dict with 'segments' key containing list of segments
        or raw parsed data (could be dict or list)
        
    Raises:
        ValueError: If both TOON and JSON parsing fail
    """
    if not response_content:
        raise ValueError("Empty response content")
    
    # Try TOON format first
    try:
        logger.info("Attempting to parse response as TOON format...")
        segments = decode_toon_to_segments(response_content)
        logger.info(f"✅ TOON parsing successful: {len(segments)} segments")
        return {"segments": segments}
    except Exception as toon_error:
        logger.warning(f"⚠️  TOON parsing failed: {toon_error}")
        logger.info("Falling back to JSON parsing...")
    
    # Fallback to JSON parsing
    try:
        # Try to extract JSON from the response
        # Look for JSON object between first { and last }
        import re
        pattern = r"\{.*\}"
        match = re.search(pattern, response_content, re.DOTALL)
        
        if not match:
            raise ValueError("No JSON object found in response")
        
        json_str = match.group()
        data = json.loads(json_str)
        
        logger.info("✅ JSON parsing successful (fallback)")
        
        # Return the data as-is (could be dict with 'segments' key or list)
        if isinstance(data, dict) and "segments" in data:
            return data
        elif isinstance(data, list):
            return {"segments": data}
        else:
            return data
            
    except Exception as json_error:
        logger.error(f"❌ JSON parsing also failed: {json_error}")
        raise ValueError(
            f"Failed to parse LLM response. TOON error: {toon_error}. JSON error: {json_error}"
        )


def encode_segments_with_wrapper(segments: List[Dict[str, Any]]) -> str:
    """
    Encode segments to TOON with a wrapper object (if needed for compatibility).
    
    Currently just calls encode_segments_to_toon, but kept for future flexibility.
    """
    return encode_segments_to_toon(segments)

