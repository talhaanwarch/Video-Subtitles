"""
Debug utilities for LLM processing.

This module provides utilities for debugging and logging LLM interactions.
Should be disabled or removed in production.
"""

import json
import time
from pathlib import Path
from typing import Dict, Any, List
from core.utils.logger import logger


# Debug configuration
DEBUG_ENABLED = True  # Set to False to disable debug file output
DEBUG_DIR = Path("/media/talha/work/projects/Video-Subtitles/tmp")


def save_debug_input(
    batch: List[Dict[str, Any]],
    toon_input: str,
    model: str
) -> None:
    """
    Save TOON input and original JSON to debug file.
    
    Args:
        batch: Original batch segments
        toon_input: TOON-formatted input string
        model: Model name being used
    """
    if not DEBUG_ENABLED:
        return
    
    try:
        timestamp = int(time.time() * 1000)
        DEBUG_DIR.mkdir(parents=True, exist_ok=True)
        
        debug_file = DEBUG_DIR / f"toon_input_{timestamp}.txt"
        with open(debug_file, "w", encoding="utf-8") as f:
            f.write(f"=== TOON INPUT ===\n")
            f.write(f"Batch size: {len(batch)}\n")
            f.write(f"Model: {model}\n\n")
            f.write(toon_input)
            f.write("\n\n=== ORIGINAL JSON ===\n")
            f.write(json.dumps(batch, ensure_ascii=False, indent=2))
        
        logger.info(f"💾 Debug: Saved input to {debug_file}")
    except Exception as e:
        logger.error(f"❌ Failed to save debug input: {e}", exc_info=True)


def save_debug_llm_response(
    content: str,
    model: str,
    temperature: float
) -> None:
    """
    Save raw LLM response to debug file.
    
    Args:
        content: Raw LLM response content
        model: Model name used
        temperature: Temperature setting used
    """
    if not DEBUG_ENABLED:
        return
    
    try:
        timestamp = int(time.time() * 1000)
        DEBUG_DIR.mkdir(parents=True, exist_ok=True)
        
        debug_file = DEBUG_DIR / f"toon_llm_response_{timestamp}.txt"
        with open(debug_file, "w", encoding="utf-8") as f:
            f.write(f"=== RAW LLM RESPONSE ===\n")
            f.write(f"Model: {model}\n")
            f.write(f"Temperature: {temperature}\n\n")
            f.write(content)
        
        logger.info(f"💾 Debug: Saved raw LLM response to {debug_file}")
    except Exception as e:
        logger.error(f"❌ Failed to save debug LLM response: {e}", exc_info=True)


def save_debug_output(
    result: List[Dict[str, Any]],
    model: str
) -> None:
    """
    Save processed output to debug file.
    
    Args:
        result: Processed segments
        model: Model name used
    """
    if not DEBUG_ENABLED:
        return
    
    try:
        timestamp = int(time.time() * 1000)
        DEBUG_DIR.mkdir(parents=True, exist_ok=True)
        
        debug_file = DEBUG_DIR / f"toon_output_{timestamp}.txt"
        with open(debug_file, "w", encoding="utf-8") as f:
            f.write(f"=== PROCESSED OUTPUT ===\n")
            f.write(f"Batch size: {len(result)}\n")
            f.write(f"Model: {model}\n\n")
            f.write(f"=== RESULT JSON ===\n")
            f.write(json.dumps(result, ensure_ascii=False, indent=2))
        
        logger.info(f"💾 Debug: Saved output to {debug_file}")
    except Exception as e:
        logger.error(f"❌ Failed to save debug output: {e}", exc_info=True)

