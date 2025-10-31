from openai import AsyncOpenAI
from typing import Dict, Any, List, Optional
import asyncio
import time, json, tiktoken
from models import ProcessingConfig

from core.llm.utils import resolve_llm_credentials
from core.utils.logger import logger

from dotenv import load_dotenv
load_dotenv()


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


async def process_batch_with_llm(
    batch: List[Dict[str, Any]],
    system_prompt: str,
    summary: str,
    config: ProcessingConfig
) -> List[Dict[str, Any]]:
    """
    Process a single batch of segments with LLM.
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
        {"role": "user", "content": json.dumps(batch, ensure_ascii=False)}
    ]
    logger.info(f"LLM model: {config.llm.model}")
    try:
        completion = await client.chat.completions.create(
            model=config.llm.model,
            messages=messages,
            temperature=getattr(config.llm, "temperature", 0.2),
            response_format={"type": "json_object"}
        )
        
        if not completion.choices:
            logger.warning("No choices returned from LLM")
            return batch
        
        content = completion.choices[0].message.content
        if not content:
            logger.warning("Empty content from LLM")
            return batch
        
        try:
            data = json.loads(content)
            if isinstance(data, dict) and "segments" in data:
                return data["segments"]
            elif isinstance(data, list):
                return data
            else:
                logger.warning(f"Unexpected data format: {type(data)}")
                return batch
                
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse JSON response: {e}")
            logger.error(f"Response content: {repr(content)}")
            return batch
            
    except Exception as e:
        logger.error(f"LLM processing failed: {e}")
        return batch


async def process_segments_with_summary(
    segments: List[Dict[str, Any]],
    config: ProcessingConfig,
    system_prompt: str,
    summary: Optional[str] = None
) -> List[Dict[str, Any]]:
    """
    Process segments using batching with summary context.
    
    Args:
        segments: List of transcript segments
        config: Processing configuration
        system_prompt: System prompt for the LLM
        summary: Pre-generated summary (if None, will generate one)
    
    Returns:
        Processed segments with preserved timestamps
    """
    if not segments:
        return []
    
    
    # Get configuration values
    batch_size = getattr(config.llm, "batch_token_limit", 3000)
    max_workers = getattr(config.llm, "workers", 4)
    
    # Split into batches on segment boundaries
    batches = split_segments_by_token_limit(segments, batch_size)
    logger.info(f"Split {len(segments)} segments into {len(batches)} batches")
    
    if not batches:
        return segments
    
    # Process batches in parallel
    processed_segments = []

    async def process_single_batch(batch_data):
        batch_idx, batch = batch_data
        logger.info(f"Processing batch {batch_idx + 1}/{len(batches)} ({len(batch)} segments)")
        return await process_batch_with_llm(batch, system_prompt, summary, config)
    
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
    
    # Ensure timestamps are preserved from original segments
    final_segments = []
    for i, processed in enumerate(processed_segments):
        if i < len(segments):
            # Preserve original timestamps
            final_segment = {
                "start": segments[i]["start"],
                "end": segments[i]["end"],
                "text": processed.get("text", segments[i].get("text", ""))
            }
            final_segments.append(final_segment)
        else:
            # This shouldn't happen, but handle gracefully
            final_segments.append(processed)
    
    # If we have fewer processed segments than original, fill with originals
    while len(final_segments) < len(segments):
        idx = len(final_segments)
        final_segments.append(segments[idx])
    
    logger.info(f"Processing complete: {len(final_segments)} segments processed")
    return final_segments


