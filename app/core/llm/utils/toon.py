"""
TOON format utilities for encoding/decoding subtitle segments.

TOON (Token-Oriented Object Notation) is a compact format designed to reduce
token usage in LLM interactions. This module provides functions to convert
between Python data structures and TOON format.
"""

from typing import Dict, Any, List, Union, Optional
import json
import re
import toon_format as toon
from core.utils.logger import logger


def _fix_unquoted_commas_in_toon(toon_string: str) -> str:
    """
    Fix TOON format responses by ensuring proper formatting:
    1. All text fields are quoted
    2. Data rows have proper 2-space indentation (required by TOON library)
    
    The TOON library requires:
    - Text fields with commas to be quoted (e.g., "Hello, world")
    - Data rows to be indented with 2 spaces after the header
    
    However, LLMs sometimes return:
    - Unquoted text (causes "Expected 3 values in row, but got N" errors)
    - Unindented data rows (causes "Expected N rows, but got 0" errors)
    
    This function fixes both issues:
    1. Identifying data rows (lines starting with numbers)
    2. Merging multi-line text fields by collecting continuation lines
    3. Quoting all text fields (whether they contain commas or not)
    4. Ensuring proper 2-space indentation for all data rows
    
    Args:
        toon_string: TOON format string that may have formatting issues
        
    Returns:
        Fixed TOON string with proper formatting
    """
    lines = toon_string.split('\n')
    # Remove lines that contain only backticks (with optional text like "toon" or whitespace)
    # This handles cases like ```toon at the start and ``` at the end
    filtered_lines = []
    for line in lines:
        stripped = line.strip()
        # Skip lines that are just backticks (```) or start with backticks (```toon, ```json, etc.)
        if stripped.startswith('```') or stripped == '```':
            continue
        filtered_lines.append(line)
    lines = filtered_lines
    fixed_lines = []
    i = 0
    in_data_section = False  # Track if we're in the data section after header
    
    while i < len(lines):
        line = lines[i]
        stripped = line.strip()
        
        # Skip empty lines
        if not stripped:
            fixed_lines.append(line)
            i += 1
            continue
        
        # Check if this is a header line
        if stripped.startswith('segments[') or (stripped.startswith('[') and '{' in stripped and '}' in stripped):
            fixed_lines.append(line)
            in_data_section = True  # Next lines should be data rows
            i += 1
            continue
        
        # Check if this is a data row (starts with a number, indicating start time)
        # Pattern: optional whitespace, number, comma, number, comma, text
        data_row_match = re.match(r'^(\s*)(\d+\.?\d*)\s*,\s*(\d+\.?\d*)\s*,(.*)$', line)
        
        if data_row_match:
            original_indent = data_row_match.group(1)
            start = data_row_match.group(2)
            end = data_row_match.group(3)
            text_part = data_row_match.group(4).strip()
            
            # Ensure proper indentation: TOON library requires 2 spaces for data rows
            # If we're in data section and row has no/minimal indentation, add 2 spaces
            if in_data_section and len(original_indent) < 2:
                indent = '  '  # 2 spaces
            else:
                indent = original_indent if len(original_indent) >= 2 else '  '
            
            # Collect continuation lines (lines that don't start with a number)
            continuation_lines = []
            j = i + 1
            while j < len(lines):
                next_line = lines[j]
                next_stripped = next_line.strip()
                
                # Stop if we hit an empty line followed by a data row or header
                if not next_stripped:
                    # Check if next non-empty line is a data row
                    k = j + 1
                    while k < len(lines) and not lines[k].strip():
                        k += 1
                    if k < len(lines) and re.match(r'^\s*\d+\.?\d*\s*,', lines[k]):
                        break
                    continuation_lines.append(next_line)
                    j += 1
                    continue
                
                # Stop if next line is a data row (starts with number) or header
                if (re.match(r'^\s*\d+\.?\d*\s*,', next_stripped) or
                    next_stripped.startswith('segments[') or
                    (next_stripped.startswith('[') and '{' in next_stripped and '}' in next_stripped)):
                    break
                
                # This is a continuation line
                continuation_lines.append(next_stripped)
                j += 1
            
            # Combine text part with continuation lines
            full_text = text_part
            if continuation_lines:
                full_text = ' '.join([text_part] + continuation_lines)
            
            # Always quote text fields for consistency and to handle commas
            # Check if text was already quoted (has quotes at start/end)
            was_quoted = full_text.strip().startswith('"') and full_text.strip().endswith('"')
            
            # Strip quotes from both ends, handling cases with extra quotes
            unquoted_text = full_text.strip()
            while unquoted_text.startswith('"') and unquoted_text.endswith('"'):
                unquoted_text = unquoted_text[1:-1].strip()
            while unquoted_text.startswith("'") and unquoted_text.endswith("'"):
                unquoted_text = unquoted_text[1:-1].strip()
            
            # Only escape quotes if the text was already quoted (quotes inside quoted string)
            # Otherwise, keep quotes as-is since they're not inside a quoted context
            if was_quoted and '"' in unquoted_text:
                # Escape quotes inside the text (replace " with \")
                # This handles cases like: "A Bloody Journey" inside quoted text
                escaped_text = unquoted_text.replace('"', '\\"')
            else:
                # Keep text as-is (no escaping needed)
                escaped_text = unquoted_text
            
            # Re-quote the text properly
            fixed_lines.append(f'{indent}{start},{end},"{escaped_text}"')
            
            # Skip the continuation lines we processed
            i = j
        else:
            # Not a data row, keep as-is but reset data section flag
            if stripped.startswith('[') or stripped.startswith('segments['):
                in_data_section = True
            fixed_lines.append(line)
            i += 1
    
    return '\n'.join(fixed_lines)


def convert_json_to_toon(segments: List[Dict[str, Any]]) -> str:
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
        return toon_string
    except Exception as e:
        logger.error(f"❌ Failed to encode segments to TOON: {e}")
        # Fallback to JSON if TOON encoding fails
        logger.warning(f"Falling back to JSON format")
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
        # First, try to fix unquoted commas in text fields
        # This handles cases where LLM returns unquoted text with commas
        fixed_toon_string = _fix_unquoted_commas_in_toon(toon_string)
        
        # Decode TOON to Python object using toon library
        data = toon.decode(fixed_toon_string)
        
        # Data should be a list of segments
        if not isinstance(data, list):
            raise ValueError(f"Expected list of segments, got: {type(data)}")
        
        segments = data
        
        # Validate and normalize segments
        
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
        
        return result
        
    except Exception as e:
        
        raise ValueError(f"TOON decoding failed: {e}")


def convert_toon_to_json(response_content: str, batch: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Parse LLM response, trying TOON format first, then falling back to JSON.
    
    Args:
        response_content: Raw response content from LLM
        
    Returns:
        List of segments
        
    Raises:
        ValueError: If both TOON and JSON parsing fail
    """
    if not response_content:
        raise ValueError("Empty response content")
    
    # Clean the response content (strip whitespace)
    response_content = response_content.strip()
    
    
    # Try TOON format first
    toon_error = None
    try:
        segments = decode_toon_to_segments(response_content)
        return segments
    except Exception as e:
        toon_error = e
        # Log the raw response content when TOON parsing fails (truncate if too long)
        logger.warning(
            f"⚠️  TOON parsing failed: {toon_error}\n"
            f"   TOON failed Raw response :\n{response_content}\n"
            f"   TOON failed INput: {convert_json_to_toon(batch)}\n"
        )
        raise ValueError(f"TOON failed parsing failed: {toon_error}")
        
