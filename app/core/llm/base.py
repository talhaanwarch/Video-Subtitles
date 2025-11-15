"""
LLM-based subtitle processing module.

This module provides the core functionality for processing subtitle segments
using Large Language Models (LLMs). It handles:
- Batching of segments based on token limits
- Parallel/sequential processing of batches
- Retry mechanisms for API failures and validation errors
- Segment alignment and validation

Architecture:
    1. Split segments into token-limited batches
    2. Process each batch with LLM (with retry on failure)
    3. Validate and align results with original timestamps
    4. Combine all batches maintaining order
"""

# Standard library imports
import asyncio
import json
from typing import Dict, Any, List, Optional

# Third-party imports
from dotenv import load_dotenv
from openai import AsyncOpenAI, APIError
from tenacity import (
    retry,
    stop_after_attempt,
    wait_exponential,
    retry_if_exception_type,
    after_log
)

# Local imports - organized by category
from models import ProcessingConfig
from core.utils.logger import logger

# LLM utilities
from core.llm.utils.others import resolve_llm_credentials
from core.llm.utils.toon import convert_json_to_toon, convert_toon_to_json
from core.llm.utils.batching import split_segments_by_token_limit
from core.llm.utils.validation import (
    SegmentCountMismatchError,
    validate_and_align_segments,
    validate_final_segment_count
)


# Load environment variables
load_dotenv()


# ============================================================================
# SECTION 1: Retry Callbacks
# ============================================================================

def _log_segment_mismatch_retry(retry_state):
    """
    Custom callback to log retry attempts for segment count mismatches or parsing errors.
    
    Args:
        retry_state: Tenacity retry state object
    """
    exception = retry_state.outcome.exception() if retry_state.outcome else None
    error_type = type(exception).__name__ if exception else "Unknown"
    
    if isinstance(exception, SegmentCountMismatchError):
        error_msg = "Segment count mismatch detected"
    elif isinstance(exception, ValueError):
        error_msg = "Parsing error detected"
    else:
        error_msg = f"{error_type} detected"
    
    logger.warning(
        f"🔄 RETRY ATTEMPT {retry_state.attempt_number} - "
        f"{error_msg}. Retrying in {retry_state.next_action.sleep}s..."
    )


def _log_api_error_retry(retry_state):
    """
    Custom callback to log retry attempts for API errors.
    
    Args:
        retry_state: Tenacity retry state object
    """
    exception = retry_state.outcome.exception() if retry_state.outcome else None
    error_type = type(exception).__name__ if exception else "Unknown"
    
    # Extract error details if available (status_code is available on APIStatusError subclasses)
    error_details = ""
    if exception:
        status_code = getattr(exception, 'status_code', None)
        if status_code:
            error_details = f" (HTTP {status_code})"
    
    logger.warning(
        f"🔄 API RETRY ATTEMPT {retry_state.attempt_number} - "
        f"{error_type}{error_details}. Retrying in {retry_state.next_action.sleep}s..."
    )


# ============================================================================
# SECTION 2: LLM API Interaction
# ============================================================================

@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=2, max=10),
    retry=retry_if_exception_type((APIError,)),
    before_sleep=_log_api_error_retry,
    after=after_log(logger, logger.level),
    reraise=True
)
async def _call_llm_api(
    client: AsyncOpenAI,
    model: str,
    messages: List[Dict[str, str]],
    temperature: float
) -> Dict[str, Any]:
    """
    Make LLM API call with automatic retry on failure.
    
    Retries up to 3 times with exponential backoff for API errors.
    Note: Authentication errors (401) will be retried but typically won't succeed
    unless credentials are fixed.
    
    Args:
        client: Initialized OpenAI async client
        model: Model name to use
        messages: Chat messages (system + user prompts)
        temperature: Sampling temperature
    
    Returns:
        Raw response content string from LLM
    
    Raises:
        ValueError: If API returns empty/invalid response
        APIError: If all retry attempts fail for API errors
    """
    # Make API call
    completion = await client.chat.completions.create(
        model=model,
        messages=messages,
        temperature=temperature
    )
    
    # Validate response
    if not completion.choices:
        logger.error(
            f"❌ No choices returned from LLM\n"
            f"   Model: {model}\n"
            f"   Messages count: {len(messages)}\n"
            f"   Last user message preview: {messages[-1].get('content', '')[:200] if messages else 'N/A'}"
        )
        raise ValueError("No choices returned from LLM")
    
    content = completion.choices[0].message.content
    if not content:
        logger.error(
            f"❌ Empty content from LLM\n"
            f"   Model: {model}\n"
            f"   Messages count: {len(messages)}\n"
            f"   Last user message preview: {messages[-1].get('content', '')[:200] if messages else 'N/A'}"
        )
        raise ValueError("Empty content from LLM")
    
    return content


# ============================================================================
# SECTION 3: Batch Processing
# ============================================================================

@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=2, max=10),
    retry=retry_if_exception_type((SegmentCountMismatchError, ValueError)),
    before_sleep=_log_segment_mismatch_retry,
    after=after_log(logger, logger.level),
    reraise=True
)
async def _process_and_validate_batch(
    client: AsyncOpenAI,
    batch: List[Dict[str, Any]],
    messages: List[Dict[str, str]],
    config: ProcessingConfig,
) -> List[Dict[str, Any]]:
    """
    Process a batch with LLM and validate segment count.
    
    Retries up to 3 times if segment count doesn't match OR if parsing fails.
    This function coordinates the LLM call and validation in one retriable unit.
    
    Args:
        client: OpenAI async client
        batch: Segment batch to process
        messages: Chat messages for LLM
        config: Processing configuration
    
    Returns:
        Validated and aligned segments
    
    Raises:
        SegmentCountMismatchError: If count mismatch persists after retries
        ValueError: If response format is unexpected (parsing errors)
    """
    # Call LLM API (has its own retry mechanism for API failures)
    content = await _call_llm_api(
        client=client,
        model=config.llm.model,
        messages=messages,
        temperature=getattr(config.llm, "temperature", 0.1)
    )
    
    
    parsed_data = convert_toon_to_json(content,batch)
    
    # parsed_data should be a list of segments
    if not isinstance(parsed_data, list):
        raise ValueError(f"Unexpected parsed_data format: expected list, got {type(parsed_data)}")
    
    # Validate and align (raises SegmentCountMismatchError if count doesn't match)
    return validate_and_align_segments(batch, parsed_data)


async def process_single_with_llm(
    batch: List[Dict[str, Any]],
    system_prompt: str,
    config: ProcessingConfig,
) -> List[Dict[str, Any]]:
    """
    Process a single batch of segments with LLM.
    
    This is the main entry point for processing a batch. It:
    1. Initializes LLM client
    2. Encodes segments to TOON format
    3. Creates prompt messages
    4. Calls LLM with retry mechanisms
    5. Returns validated results or original batch on failure
    
    Args:
        batch: List of segments to process
        system_prompt: System prompt for the LLM (should include summary and subtitle_language if needed)
        config: Processing configuration
    
    Returns:
        Processed segments (or original batch if processing fails)
    """
    # Validate API credentials
    api_key, base_url = resolve_llm_credentials(config)
    if not api_key:
        logger.warning("No API key available for batch processing")
        return batch
    
    # Create OpenAI async client
    client = AsyncOpenAI(base_url=base_url, api_key=api_key)
    
    # Encode batch to TOON format
    toon_input = convert_json_to_toon(batch)
    # Construct prompt messages
    messages = [
        {"role": "system", "content": system_prompt},
        {
            "role": "user", 
            "content": (
                f"IMPORTANT: You MUST return exactly {len(batch)} segments in TOON format. "
                f"Do not merge, split, or skip any segments.\n\n"
                f"{toon_input}"
            )
        }
    ]
    
    
    try:
        # Process and validate with retry on segment count mismatch
        result = await _process_and_validate_batch(client, batch, messages, config)
        
            
        return result
        
    except SegmentCountMismatchError as e:
        logger.error(
            f"❌ SEGMENT COUNT MISMATCH AFTER ALL 3 RETRY ATTEMPTS: {e}\n"
            f"   Falling back to original segments to preserve data integrity."
        )
        return batch
    except ValueError as e:
        # Log input batch info for debugging
        logger.error(
            f"❌ Failed to parse TOON/JSON response: {e}\n"
        )
        return batch
    except APIError as e:
        # Log API errors with more context
        error_type = type(e).__name__
        status_code = getattr(e, 'status_code', None)
        if status_code:
            logger.error(
                f"❌ LLM API call failed after retries: {error_type} (HTTP {status_code}) - {e}\n"
            )
        else:
            logger.error(
                f"❌ LLM API call failed after retries: {error_type} - {e}\n"
            )
        return batch
    except Exception as e:
        # Log other unexpected errors
        error_type = type(e).__name__
        logger.error(
            f"❌ LLM processing failed (unexpected error): {error_type} - {e}\n"
        )
        return batch


# ============================================================================
# SECTION 4: Main Orchestration
# ============================================================================

async def process_segments_with_summary(
    segments: List[Dict[str, Any]],
    config: ProcessingConfig,
    system_prompt: str,
) -> List[Dict[str, Any]]:
    """
    Process segments using batching with summary context (main entry point).
    
    This is the high-level orchestration function that:
    1. Splits segments into token-limited batches
    2. Processes batches in parallel or sequentially
    3. Validates final results
    4. Returns processed segments with preserved timestamps
    
    Args:
        segments: List of transcript segments to process
        config: Processing configuration (includes LLM settings)
        system_prompt: System prompt for the LLM (should include summary and subtitle_language if needed)
    
    Returns:
        Processed segments with preserved timestamps and exact alignment
        (or original segments if processing fails)
    """
    if not segments:
        return []
    
    # Use internal implementation
    return await _process_segments_internal(segments, config, system_prompt)


async def _process_segments_internal(
    segments: List[Dict[str, Any]],
    config: ProcessingConfig,
    system_prompt: str,
) -> List[Dict[str, Any]]:
    """Internal implementation."""
    
    # Extract configuration
    batch_size = getattr(config.llm, "batch_token_limit", 1000)
    max_workers = getattr(config.llm, "workers", 4)
    
    # Split into token-limited batches
    batches = split_segments_by_token_limit(segments, batch_size)
    logger.info(f"Split {len(segments)} segments into {len(batches)} batches")
    
    if not batches:
        return segments
    
    # Helper function to process a single batch
    async def process_single_batch(batch_data):
        batch_idx, batch = batch_data
        return await process_single_with_llm(
            batch, system_prompt, config
        )
    
    # Process batches
    processed_segments = []
    
    if len(batches) > 1 and max_workers > 1:
        # Parallel processing with asyncio.gather()
        batch_data = [(i, batch) for i, batch in enumerate(batches)]
        tasks = [process_single_batch(bd) for bd in batch_data]
        results = await asyncio.gather(*tasks, return_exceptions=True)
        
        # Combine results, handle exceptions
        for batch_idx, result in enumerate(results):
            if isinstance(result, Exception):
                logger.error(f"Batch {batch_idx} failed: {result}")
                # Fallback to original segments for failed batch
                original_batch = batch_data[batch_idx][1]
                processed_segments.extend(original_batch)
            else:
                processed_segments.extend(result)
    else:
        # Sequential processing
        for i, batch in enumerate(batches):
            result = await process_single_batch((i, batch))
            processed_segments.extend(result)
    
    # Final validation: ensure exact count match
    if not validate_final_segment_count(processed_segments, segments):
        logger.error("Using original segments due to count mismatch")
        return segments
    
    logger.info(f"✅ Processing complete: {len(processed_segments)} segments processed successfully")
    return processed_segments


