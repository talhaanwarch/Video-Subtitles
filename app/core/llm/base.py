"""Base LLM processing module for transcript enhancement and translation.

This module provides the core functionality for processing transcripts using
Large Language Models (LLMs). It handles batching, parallel processing, and
consistent formatting across different LLM providers.
"""

import os
import sys
import json
from typing import Callable, Dict, Any, List, Optional, Tuple
from concurrent.futures import ThreadPoolExecutor, as_completed
import time
import tiktoken
from models import ProcessingConfig

from dotenv import load_dotenv

load_dotenv()



from core.llm.utils import resolve_llm_credentials
from core.utils import logger




def _num_tokens_from_string(string: str) -> int:
    """Calculate the number of tokens in a string using tiktoken.
    
    Uses the cl100k_base encoding (used by GPT-4 and similar models) to estimate
    token count for batch size calculation and token limit management.
    
    Args:
        string (str): Input text to count tokens for.

    Returns:
        int: Number of tokens in the string.

    Example:
        >>> token_count = _num_tokens_from_string("Hello world!")
        >>> print(f"Token count: {token_count}")
    """
    encoding = tiktoken.get_encoding("cl100k_base")
    return len(encoding.encode(string))


def split_segments_by_token_limit(
    segments: List[Dict[str, Any]], max_tokens: int
) -> List[Tuple[int, int, List[Dict[str, Any]]]]:
    """Split into batches on segment boundaries. Returns list of (start_idx, end_idx_exclusive, batch)."""
    batches: List[Tuple[int, int, List[Dict[str, Any]]]] = []
    current: List[Dict[str, Any]] = []
    current_tokens = 0
    batch_start_idx = 0
    for idx, seg in enumerate(segments):
        seg_tokens = _num_tokens_from_string(str(seg.get("text", ""))) + 2
        if not current:
            current = [seg]
            current_tokens = seg_tokens
            batch_start_idx = idx
            continue
        if current_tokens + seg_tokens > max_tokens:
            batches.append((batch_start_idx, idx, current))
            current = [seg]
            current_tokens = seg_tokens
            batch_start_idx = idx
        else:
            current.append(seg)
            current_tokens += seg_tokens
    if current:
        batches.append((batch_start_idx, batch_start_idx + len(current), current))
    return batches


def summarize_transcript(
    segments: List[Dict[str, Any]], config: ProcessingConfig, max_summary_tokens: int
) -> str:
    from openai import OpenAI

    api_key, base_url = resolve_llm_credentials(config)
    if not api_key:
        return ""
    client = OpenAI(base_url=base_url, api_key=api_key)

    system = (
        "You will receive a transcript as JSON segments. Summarize the entire transcript succinctly. "
        "Focus on: key topics, terminology, proper nouns, speaker names, acronyms, numbers, and style preferences. "
        "Keep it factual. Do NOT invent details. Keep under the requested token budget. Return plain text only."
        "Transcript can be in any language. Summarize it in the same language as the transcript."
    )

    try:
        print(f"Summarizing transcript started...")
        start = time.time()
        completion = client.chat.completions.create(
            model=config.llm.model,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": json.dumps(segments, ensure_ascii=False)},
            ],
            temperature=max(0.0, min(0.5, float(getattr(config.llm, "temperature", 0.2)))),
            max_tokens=max(128, int(max_summary_tokens)),
        )
        end = time.time()
        print(f"Summarizing transcript completed in {end - start} seconds.")
        if getattr(completion, "choices", None):
            summary = completion.choices[0].message.content or ""
            return summary
    except Exception as e:  # pragma: no cover - network errors
        raise Exception(f"Failed to summarize transcript {e}. Fix the issue first.")


def _call_llm_on_batch(
    batch_segments: List[Dict[str, Any]],
    config: ProcessingConfig,
    system_prompt: str,
    temperature: float,
    context_summary: Optional[str] = None,
) -> List[Dict[str, Any]]:
    from openai import OpenAI

    api_key, base_url = resolve_llm_credentials(config)
    if not api_key:
        logger.warning(
            f"LLM backend '{getattr(config.llm, 'backend', 'groq')}' selected but API key is missing. Skipping."
        )
        return batch_segments

    client = OpenAI(base_url=base_url, api_key=api_key)

    messages = [
        {"role": "system", "content": system_prompt},
    ]
    if context_summary:
        messages.append(
            {
                "role": "system",
                "content": "GLOBAL CONTEXT SUMMARY (for consistency across batches, do not add new info):\n"
                + context_summary,
            }
        )
    messages.append({"role": "user", "content": json.dumps(batch_segments, ensure_ascii=False)})

    request_kwargs = {
        "model": config.llm.model,
        "messages": messages,
        "temperature": float(temperature),
    }

    print(f"Calling LLM on batch started...")
    start = time.time()
    completion = client.chat.completions.create(
        **request_kwargs,
        response_format={"type": "json_object"},
    )
    end = time.time()
    print(f"Calling LLM on batch completed in {end - start} seconds.")

    if not getattr(completion, "choices", None):
        raise RuntimeError("LLM completion returned no choices")

    content = completion.choices[0].message.content
    
    try:
        data = json.loads(content)
    except Exception as e:
        logger.error(f"JSON parsing failed: {e}")
        logger.error(f"Content that failed to parse: {repr(content)}")
        

    if isinstance(data, dict) and "segments" in data:
        return data["segments"]
    if isinstance(data, list):
        return data


def process_batched_with_llm(
    segments: List[Dict[str, Any]],
    config: ProcessingConfig,
    build_system_prompt: Callable[[Optional[str]], str],
    *,
    batch_token_limit: Optional[int] = None,
    workers: Optional[int] = None,
    summary_max_tokens: Optional[int] = None,
    temperature: Optional[float] = None,
    pre_generated_summary: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Generic batched LLM processing for transcripts.

    - Splits on segment boundaries using token estimates
    - Generates a global summary once and attaches it to each batch
    - Processes batches in parallel (threads)
    - Strictly preserves original start/end timestamps and ordering
    """
    if not segments:
        return []

    # Resolve effective settings from config when not provided
    effective_batch_limit = int(batch_token_limit if batch_token_limit is not None else getattr(config.llm, "batch_token_limit", 1000))
    effective_workers = int(workers if workers is not None else getattr(config.llm, "workers", 4))
    effective_summary_tokens = int(summary_max_tokens if summary_max_tokens is not None else getattr(config.llm, "summary_max_tokens", 512))
    effective_temperature = float(temperature if temperature is not None else getattr(config.llm, "temperature", 0.2))

    logger.info(
        f"Processor settings: batch_token_limit={effective_batch_limit}, workers={effective_workers}, summary_max_tokens={effective_summary_tokens}, temperature={effective_temperature}"
    )

    # Use pre-generated summary if provided, otherwise compute new one
    if pre_generated_summary is not None:
        global_summary = pre_generated_summary
        logger.info("Using pre-generated summary for consistency across batches")
    else:
        global_summary = summarize_transcript(segments, config, effective_summary_tokens)
        logger.info("Generated new summary for consistency across batches")

    batches = split_segments_by_token_limit(segments, effective_batch_limit)
    logger.info(
        f"Processor: {len(segments)} segments split into {len(batches)} batch(es) (limit={effective_batch_limit} tokens)."
    )

    processed_batches: List[Tuple[int, int, List[Dict[str, Any]]]] = []

    def _run_batch(start_idx: int, end_idx: int, batch: List[Dict[str, Any]]):
        system_prompt = build_system_prompt(global_summary)
        processed = _call_llm_on_batch(
            batch,
            config,
            system_prompt=system_prompt,
            temperature=effective_temperature,
            context_summary=global_summary,
        )
        return (start_idx, end_idx, processed)

    if max(1, int(effective_workers)) > 1 and len(batches) > 1:
        with ThreadPoolExecutor(max_workers=max(1, int(effective_workers))) as ex:
            futures = [ex.submit(_run_batch, s, e, b) for (s, e, b) in batches]
            for fut in as_completed(futures):
                try:
                    processed_batches.append(fut.result())
                except Exception as e:  # pragma: no cover - network errors
                    logger.error(f"Batch processing failed: {e}")
    else:
        for s, e, b in batches:
            try:
                processed_batches.append(_run_batch(s, e, b))
            except Exception as e:  # pragma: no cover - network errors
                logger.error(f"Batch processing failed: {e}")

    # Reassemble in correct order
    processed_batches.sort(key=lambda x: x[0])

    processed_all: List[Dict[str, Any]] = []
    for (start_idx, end_idx, processed_batch) in processed_batches:
        orig_batch = segments[start_idx:end_idx]
        if len(processed_batch) != len(orig_batch):
            logger.warning(
                f"Processed batch size mismatch at [{start_idx}:{end_idx}]: got {len(processed_batch)} vs {len(orig_batch)}. Aligning by index."
            )
        count = min(len(processed_batch), len(orig_batch))
        for i in range(count):
            fixed = {
                "start": orig_batch[i].get("start"),
                "end": orig_batch[i].get("end"),
                "text": str(processed_batch[i].get("text", orig_batch[i].get("text", ""))),
            }
            processed_all.append(fixed)
        if len(orig_batch) > count:
            for i in range(count, len(orig_batch)):
                processed_all.append(orig_batch[i])

    if len(processed_all) != len(segments):
        logger.warning(
            f"Final processed segment count {len(processed_all)} differs from input {len(segments)}. Truncating/patching."
        )
        processed_all = processed_all[: len(segments)]
        while len(processed_all) < len(segments):
            processed_all.append(segments[len(processed_all)])

    for i in range(len(processed_all)):
        processed_all[i]["start"] = segments[i].get("start")
        processed_all[i]["end"] = segments[i].get("end")

    return processed_all


