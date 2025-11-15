from openai import AsyncOpenAI
from typing import Dict, Any, List, Optional
import asyncio
import time, json, tiktoken
from models import ProcessingConfig
from tenacity import (
    retry,
    stop_after_attempt,
    wait_exponential,
    retry_if_exception_type,
    before_sleep_log,
    after_log
)

from core.llm.utils import resolve_llm_credentials,extract_json_with_regex
from core.utils.logger import logger

from dotenv import load_dotenv
load_dotenv()


class SegmentCountMismatchError(Exception):
    """Raised when LLM returns different number of segments than expected."""
    pass


def _num_tokens_from_string(string: str) -> int:
    """Estimate token count for a string."""
    encoding = tiktoken.get_encoding("cl100k_base")
    return len(encoding.encode(string))

 


def split_segments_by_token_limit(
    segments: List[Dict[str, Any]], max_tokens: int
) -> List[List[Dict[str, Any]]]:
    """
    Split segments into batches on segment boundaries based on token count.
    Returns list of segment batches (not tuples with indices).
    """
    if not segments:
        return []
    
    batches = []
    current_batch = []
    current_tokens = 0
    
    for segment in segments:
        segment_text = segment.get("text", "")
        segment_tokens = _num_tokens_from_string(segment_text) + 10  # Buffer for JSON structure
        
        # If this is the first segment in the batch, always add it
        if not current_batch:
            current_batch = [segment]
            current_tokens = segment_tokens
            continue
            
        # If adding this segment would exceed the limit, start a new batch
        if current_tokens + segment_tokens > max_tokens:
            batches.append(current_batch)
            current_batch = [segment]
            current_tokens = segment_tokens
        else:
            current_batch.append(segment)
            current_tokens += segment_tokens
    
    # Add the last batch if it has content
    if current_batch:
        batches.append(current_batch)
    
    return batches


@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=2, max=10),
    retry=retry_if_exception_type((Exception,)),
    before_sleep=before_sleep_log(logger, logger.level),
    reraise=True
)
async def _call_llm_api(
    client: AsyncOpenAI,
    model: str,
    messages: List[Dict[str, str]],
    temperature: float
) -> str:
    """
    Make LLM API call with retry mechanism.
    Raises exception on failure after retries.
    """
    completion = await client.chat.completions.create(
        model=model,
        messages=messages,
        temperature=temperature,
        response_format={"type": "json_object"}
    )
    
    if not completion.choices:
        raise ValueError("No choices returned from LLM")
    
    content = extract_json_with_regex(completion.choices[0].message.content)
    if not content:
        raise ValueError("Empty content from LLM")
    
    return content


def validate_and_align_segments(
    original_batch: List[Dict[str, Any]],
    processed_segments: List[Dict[str, Any]]
) -> List[Dict[str, Any]]:
    """
    Validate and align processed segments with original batch.
    Ensures exact same count and preserves original timestamps.
    Raises SegmentCountMismatchError if counts don't match (for retry logic).
    """
    # Check if segment count matches
    if len(processed_segments) != len(original_batch):
        error_msg = (
            f"⚠️  Segment count mismatch detected: expected {len(original_batch)}, "
            f"got {len(processed_segments)}. Will retry with tenacity..."
        )
        logger.warning(error_msg)
        raise SegmentCountMismatchError(error_msg)
    
    # Align timestamps from original to processed
    aligned_segments = []
    for i, (original, processed) in enumerate(zip(original_batch, processed_segments)):
        aligned_segment = {
            "start": original["start"],
            "end": original["end"],
            "text": processed.get("text", original.get("text", "")).strip()
        }
        
        # Validate that text was actually processed (not empty)
        if not aligned_segment["text"]:
            logger.warning(f"Empty text in segment {i}, using original")
            aligned_segment["text"] = original.get("text", "")
        
        aligned_segments.append(aligned_segment)
    
    return aligned_segments


def _log_retry_attempt(retry_state):
    """Custom callback to log retry attempts."""
    logger.warning(
        f"🔄 RETRY ATTEMPT {retry_state.attempt_number} - "
        f"Segment count mismatch detected. Retrying in {retry_state.next_action.sleep} seconds..."
    )


@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=2, max=10),
    retry=retry_if_exception_type((SegmentCountMismatchError,)),
    before_sleep=_log_retry_attempt,
    after=after_log(logger, logger.level),
    reraise=True
)
async def _process_and_validate_batch(
    client: AsyncOpenAI,
    batch: List[Dict[str, Any]],
    messages: List[Dict[str, str]],
    config: ProcessingConfig
) -> List[Dict[str, Any]]:
    """
    Process batch with LLM and validate segment count.
    Retries up to 3 times on SegmentCountMismatchError.
    """
    # Call LLM API with retry mechanism
    data = await _call_llm_api(
        client=client,
        model=config.llm.model,
        messages=messages,
        temperature=getattr(config.llm, "temperature", 0.2)
    )
   
    # Parse JSON response
    if isinstance(data, dict) and "segments" in data:
        processed_segments = data["segments"]
    elif isinstance(data, list):
        processed_segments = data
    else:
        raise ValueError(f"Unexpected data format: {type(data)}")
    
    # Validate and align segments (raises SegmentCountMismatchError if count doesn't match)
    return validate_and_align_segments(batch, processed_segments)


async def process_batch_with_llm(
    batch: List[Dict[str, Any]],
    system_prompt: str,
    summary: str,
    config: ProcessingConfig,
    subtitle_language: Optional[str] = None
) -> List[Dict[str, Any]]:
    """
    Process a single batch of segments with LLM.
    Includes retry mechanism for both API failures and segment count mismatches.
    
    Args:
        batch: List of segments to process
        system_prompt: System prompt for the LLM
        summary: Context summary
        config: Processing configuration
        subtitle_language: Optional source language of the subtitles
    """
    api_key, base_url = resolve_llm_credentials(config)
    if not api_key:
        logger.warning("No API key available for batch processing")
        return batch
    
    client = AsyncOpenAI(base_url=base_url, api_key=api_key)

    messages = [
        {"role": "system", "content": system_prompt},
        {
            "role": "system",
            "content": f"CONTEXT SUMMARY (use this for consistency and understanding):\n{summary}"
        },
        {
            "role": "user", 
            "content": (
                f"IMPORTANT: You MUST return exactly {len(batch)} segments. "
                f"Do not merge, split, or skip any segments.\n\n"
                f"{json.dumps(batch, ensure_ascii=False)}"
            )
        }
    ]
    
    logger.info(f"Processing batch with {len(batch)} segments using {config.llm.model}")
    
    try:
        # Process and validate with retry on segment count mismatch
        return await _process_and_validate_batch(client, batch, messages, config)
                
    except json.JSONDecodeError as e:
        logger.error(f"❌ Failed to parse JSON response: {e}")
        return batch
    except SegmentCountMismatchError as e:
        logger.error(
            f"❌ SEGMENT COUNT MISMATCH AFTER ALL 3 RETRY ATTEMPTS: {e}\n"
            f"   Falling back to original segments to preserve data integrity."
        )
        return batch
    except Exception as e:
        logger.error(f"❌ LLM processing failed after retries: {e}")
        return batch


async def process_segments_with_summary(
    segments: List[Dict[str, Any]],
    config: ProcessingConfig,
    system_prompt: str,
    summary: Optional[str] = None,
    subtitle_language: Optional[str] = None
) -> List[Dict[str, Any]]:
    """
    Process segments using batching with summary context.
    Includes proper alignment validation and retry mechanisms.
    
    Args:
        segments: List of transcript segments
        config: Processing configuration
        system_prompt: System prompt for the LLM
        summary: Pre-generated summary (if None, will generate one)
        subtitle_language: Optional source language of the subtitles
    
    Returns:
        Processed segments with preserved timestamps and exact alignment
    """
    if not segments:
        return []
    
    # Get configuration values
    batch_size = getattr(config.llm, "batch_token_limit", 1000)
    max_workers = getattr(config.llm, "workers", 4)
    
    # Split into batches on segment boundaries
    batches = split_segments_by_token_limit(segments, batch_size)
    logger.info(f"Split {len(segments)} segments into {len(batches)} batches")
    
    if not batches:
        return segments
    
    # Process batches in parallel or sequentially
    processed_segments = []

    async def process_single_batch(batch_data):
        batch_idx, batch = batch_data
        logger.info(f"Processing batch {batch_idx + 1}/{len(batches)} ({len(batch)} segments)")
        return await process_batch_with_llm(batch, system_prompt, summary, config, subtitle_language)
    
    if len(batches) > 1 and max_workers > 1:
        # Parallel processing using asyncio.gather()
        batch_data = [(i, batch) for i, batch in enumerate(batches)]
        tasks = [process_single_batch(batch_data_item) for batch_data_item in batch_data]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        # Combine results maintaining order, handle exceptions
        for batch_idx, result in enumerate(results):
            if isinstance(result, Exception):
                logger.error(f"Batch {batch_idx} processing failed: {result}")
                # For failed batches, use original segments
                original_batch = batch_data[batch_idx][1]
                processed_segments.extend(original_batch)
            else:
                processed_segments.extend(result)
    else:
        # Sequential processing
        for i, batch in enumerate(batches):
            result = await process_single_batch((i, batch))
            processed_segments.extend(result)
    
    # Final validation: ensure we have exactly the same count as original
    if len(processed_segments) != len(segments):
        logger.error(
            f"CRITICAL: Final segment count mismatch! "
            f"Expected {len(segments)}, got {len(processed_segments)}. "
            f"This indicates a batching or processing error. Using original segments."
        )
        return segments
    
    logger.info(f"Processing complete: {len(processed_segments)} segments processed successfully")
    return processed_segments


