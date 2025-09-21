# Python AI Application Async Refactoring Plan

## Executive Summary

This document outlines a comprehensive refactoring plan to convert the Python AI subtitle generation application from a problematic mix of synchronous and asynchronous code to a fully asynchronous implementation. The current architecture suffers from inefficient thread-based event loop management and blocking HTTP calls that limit scalability and performance.

### Current Issues Identified

1. **HTTP Service Sync/Async Mixing**: `artifacts.py` and `callback.py` declare async methods but use synchronous `requests.post` calls
2. **Suboptimal Architecture**: `main.py` runs async pipeline in dedicated event loops on worker threads
3. **Transcription Backend Issues**: Synchronous transcription functions called from async contexts
4. **LLM Processing Bottlenecks**: Synchronous OpenAI client calls with ThreadPoolExecutor instead of async patterns

### Refactoring Goals

- **Performance**: Eliminate blocking I/O operations for better concurrency
- **Scalability**: Support higher concurrent request loads
- **Maintainability**: Clean async/await patterns throughout the codebase
- **Production Readiness**: Robust error handling and resource management

## Detailed Analysis by Module

### 1. HTTP Services (`artifacts.py`, `callback.py`)

**Current Issues:**
- Async methods using synchronous `requests.post` calls
- Blocking I/O operations in async context
- No proper async error handling for HTTP operations

**Refactoring Approach:**
Replace `requests` with `httpx` async client for all HTTP operations.

**Code Examples:**

```python
# Current (problematic)
async def upload_artifact(self, file_path: Path, video_id: str, 
                         artifact_type: ArtifactType, execution_time_minutes: float = 0.0) -> None:
    # ... setup code ...
    response = requests.post(  # ❌ Blocking call in async function
        f"{self.node_api_url}/api/callback/upload-artifact",
        files=files,
        data=data,
        headers=headers,
        timeout=300
    )

# Refactored (async)
async def upload_artifact(self, file_path: Path, video_id: str,
                         artifact_type: ArtifactType, execution_time_minutes: float = 0.0) -> None:
    # ... setup code ...
    async with httpx.AsyncClient() as client:  # ✅ Proper async client
        response = await client.post(
            f"{self.node_api_url}/api/callback/upload-artifact",
            files=files,
            data=data,
            headers=headers,
            timeout=300
        )
```

### 2. Main Application Architecture (`main.py`)

**Current Issues:**
- ThreadPoolExecutor running async pipeline in separate event loops
- Unnecessary thread overhead and complexity
- Poor resource utilization

**Refactoring Approach:**
Run the async pipeline directly in the main event loop, eliminating thread-based execution.

**Code Examples:**

```python
# Current (problematic)
@app.post("/process/video")
async def process_video(request: ProcessVideoRequest, background_tasks: BackgroundTasks, _: str = Depends(validate_internal_api_key)):
    def _run_processing() -> None:
        # Run the async pipeline in a dedicated event loop on a worker thread
        asyncio.run(video_processor.process_video(request))  # ❌ Thread-based event loop

    processing_executor.submit(_run_processing)

# Refactored (direct async execution)
@app.post("/process/video")
async def process_video(request: ProcessVideoRequest, _: str = Depends(validate_internal_api_key)):
    # Run async pipeline directly in main event loop
    background_tasks.add_task(video_processor.process_video, request)  # ✅ Direct async execution
```

### 3. Transcription Backends

**Current Issues:**
- Synchronous transcription functions called from async contexts
- Blocking API calls in async pipeline
- No proper async error handling

**Refactoring Approach:**
Convert transcription backends to async functions using `AsyncOpenAI` client for OpenAI-compatible APIs (Groq, OpenAI) and `httpx` for other APIs (AssemblyAI).

**Code Examples:**

```python
# Current (problematic)
def transcribe_with_groq_whisper(audio_path: str, config: ProcessingConfig) -> Dict[str, Any]:
    client = OpenAI(base_url="https://api.groq.com/openai/v1", api_key=api_key)
    with open(audio_path, "rb") as f:
        transcript = client.audio.transcriptions.create(  # ❌ Blocking call
            model=config.asr.groq_model or "whisper-large-v3-turbo",
            file=f,
            # ... other params
        )

# Refactored (async) - Using AsyncOpenAI client (Recommended for OpenAI-compatible APIs)
async def transcribe_with_groq_whisper(audio_path: str, config: ProcessingConfig) -> Dict[str, Any]:
    from openai import AsyncOpenAI  # ✅ Use OpenAI's official async client

    api_key = config.api.groq_api_key or os.environ.get("GROQ_API_KEY")
    if not api_key:
        raise ValueError("Groq API key is required.")

    client = AsyncOpenAI(base_url="https://api.groq.com/openai/v1", api_key=api_key)  # ✅ Async client

    with open(audio_path, "rb") as f:
        transcript = await client.audio.transcriptions.create(  # ✅ Native async call
            model=config.asr.groq_model or "whisper-large-v3-turbo",
            file=f,
            response_format="verbose_json",
            temperature=0.1,
            language=config.video.input_language,
            timestamp_granularities=["word"]
        )

    # Process the transcript response...
    segments = []
    if hasattr(transcript, "words") and transcript.words:
        segments = process_items(transcript.words, "word", "word")
        segments = words_to_sentences(segments)

    language = getattr(transcript, "language", None)
    return {"language": language, "segments": segments}
```

**Note**: For OpenAI-compatible APIs (Groq, OpenAI), using `AsyncOpenAI` is preferred over manual `httpx` requests as it provides better error handling, automatic retries, and cleaner code.
```

### 4. LLM Processing (`core/llm/`)

**Current Issues:**
- Synchronous OpenAI client calls
- ThreadPoolExecutor for parallel processing instead of async
- Blocking operations in async context

**Refactoring Approach:**
Convert to async OpenAI client and use `asyncio.gather()` for parallel processing.

**Code Examples:**

```python
# Current (problematic)
def process_batch_with_llm(batch: List[Dict[str, Any]], system_prompt: str, summary: str, config: ProcessingConfig) -> List[Dict[str, Any]]:
    client = OpenAI(base_url=base_url, api_key=api_key)  # ❌ Sync client
    completion = client.chat.completions.create(  # ❌ Blocking call
        model=config.llm.model,
        messages=messages,
        temperature=getattr(config.llm, "temperature", 0.2),
        response_format={"type": "json_object"}
    )

# Refactored (async)
async def process_batch_with_llm(batch: List[Dict[str, Any]], system_prompt: str, summary: str, config: ProcessingConfig) -> List[Dict[str, Any]]:
    from openai import AsyncOpenAI  # ✅ Async client

    api_key, base_url = resolve_llm_credentials(config)
    if not api_key:
        return batch

    client = AsyncOpenAI(base_url=base_url, api_key=api_key)  # ✅ Async client

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "system", "content": f"CONTEXT SUMMARY: {summary}"},
        {"role": "user", "content": json.dumps(batch, ensure_ascii=False)}
    ]

    try:
        completion = await client.chat.completions.create(  # ✅ Async call
            model=config.llm.model,
            messages=messages,
            temperature=getattr(config.llm, "temperature", 0.2),
            response_format={"type": "json_object"}
        )
        # ... process response ...
    except Exception as e:
        logger.error(f"LLM processing failed: {e}")
        return batch
```

## Step-by-Step Implementation Roadmap

### Phase 1: HTTP Services Refactoring (Week 1)

1. **Update dependencies**: Ensure `httpx` is properly configured
2. **Refactor `artifacts.py`**: Convert all `requests` calls to `httpx` async calls
3. **Refactor `callback.py`**: Convert all `requests` calls to `httpx` async calls
4. **Add proper error handling**: Implement retry logic and timeout handling
5. **Testing**: Unit tests for HTTP services with mocked responses

### Phase 2: Core Architecture Improvements (Week 2)

1. **Refactor `main.py`**: Remove thread-based event loop execution
2. **Update `video_processor.py`**: Ensure all service calls are properly awaited
3. **Implement proper background task handling**: Use FastAPI's BackgroundTasks correctly
4. **Add resource management**: Proper cleanup and connection pooling
5. **Integration testing**: Test full request flow

### Phase 3: Transcription Backend Conversion (Week 3)

1. **Convert Groq Whisper**: Make `transcribe_with_groq_whisper` async
2. **Convert AssemblyAI**: Make `transcribe_with_assemblyai` async
3. **Update main transcription dispatcher**: Ensure proper async handling
4. **Add error handling**: Implement fallback mechanisms
5. **Performance testing**: Compare sync vs async performance

### Phase 4: LLM Processing Optimization (Week 4)

1. **Convert base LLM functions**: Make all OpenAI calls async
2. **Replace ThreadPoolExecutor**: Use `asyncio.gather()` for parallel processing
3. **Optimize batch processing**: Implement proper async batching
4. **Add rate limiting**: Prevent API quota exhaustion
5. **Load testing**: Test concurrent LLM processing

### Phase 5: Testing and Optimization (Week 5)

1. **Comprehensive testing**: Unit, integration, and E2E tests
2. **Performance benchmarking**: Compare before/after metrics
3. **Memory profiling**: Ensure no memory leaks
4. **Error scenario testing**: Test failure modes and recovery
5. **Documentation updates**: Update API docs and README

## Current Async Setup Evaluation

### Issues with Current Architecture

1. **Thread Safety**: Running event loops in threads can cause issues with thread-local storage
2. **Resource Overhead**: Each request spawns a new thread with its own event loop
3. **Debugging Complexity**: Stack traces become harder to follow across thread boundaries
4. **Scalability Limits**: ThreadPoolExecutor limits concurrent processing

### Production Recommendations

1. **Use `uvloop`**: Replace default asyncio event loop for better performance
2. **Implement proper connection pooling**: Reuse HTTP connections
3. **Add structured logging**: Better observability for async operations
4. **Use `asyncio.Semaphore`**: Control concurrent API calls
5. **Implement health checks**: Monitor async service health

**Recommended Production Configuration:**

```python
import asyncio
import uvloop
from contextlib import asynccontextmanager

# Use uvloop for better performance
asyncio.set_event_loop_policy(uvloop.EventLoopPolicy())

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Configure connection pools and limits
    limits = httpx.Limits(max_keepalive_connections=20, max_connections=100)
    timeout = httpx.Timeout(30.0, connect=10.0)

    # Set default client for the app
    app.state.http_client = httpx.AsyncClient(limits=limits, timeout=timeout)

    yield

    # Cleanup
    await app.state.http_client.aclose()
```

## Testing Strategy

### Unit Testing

```python
import pytest
import pytest_asyncio
from unittest.mock import AsyncMock, patch

@pytest_asyncio.asyncio
async def test_async_artifact_upload():
    """Test async artifact upload with mocked HTTP response"""
    service = ArtifactService()

    with patch('httpx.AsyncClient') as mock_client:
        mock_response = AsyncMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {"url": "https://example.com/file"}
        mock_client.return_value.__aenter__.return_value.post = AsyncMock(return_value=mock_response)

        # Test the async upload
        await service.upload_artifact(Path("/tmp/test.mp4"), "test_video", ArtifactType.AUDIO)

        # Verify the call was made correctly
        mock_client.return_value.__aenter__.return_value.post.assert_called_once()
```

### Integration Testing

```python
@pytest_asyncio.asyncio
async def test_full_processing_pipeline():
    """Test complete async processing pipeline"""
    processor = VideoProcessor(mock_callback_service, mock_artifact_service)

    request = ProcessVideoRequest(
        video_id="test_video",
        video_url="https://example.com/video.mp4",
        config=ProcessingConfig()
    )

    # This should complete without blocking
    await processor.process_video(request)

    # Verify all async calls completed
    mock_callback_service.update_progress.assert_called()
    mock_artifact_service.upload_artifact.assert_called()
```

### Load Testing

```python
import asyncio
import httpx
from locust import HttpUser, task, between

class AsyncAPITestUser(HttpUser):
    wait_time = between(1, 3)

    @task
    async def test_video_processing(self):
        async with self.client.post(
            "/process/video",
            json={
                "video_id": f"test_video_{self.user_id}",
                "video_url": "https://example.com/video.mp4",
                "config": {"asr": {"backend": "local_whisper"}}
            },
            headers={"X-Internal-API-Key": "test_key"}
        ) as response:
            assert response.status_code == 200
```

## Potential Risks and Rollback Plans

### Risk 1: Performance Regression
**Mitigation**: Implement performance monitoring and A/B testing
**Rollback**: Revert to thread-based execution if needed

### Risk 2: API Compatibility Issues
**Mitigation**: Comprehensive testing with all external APIs
**Rollback**: Maintain backward compatibility during transition

### Risk 3: Memory Leaks
**Mitigation**: Implement proper resource cleanup and monitoring
**Rollback**: Add memory profiling and leak detection

### Risk 4: Deadlocks or Race Conditions
**Mitigation**: Use `asyncio.Lock` for shared resources and proper error handling
**Rollback**: Implement timeout mechanisms and circuit breakers

## Success Metrics

1. **Performance**: 50% reduction in average response time
2. **Scalability**: Support for 2x concurrent requests
3. **Reliability**: 99%+ success rate for async operations
4. **Resource Usage**: 30% reduction in memory usage per request
5. **Maintainability**: Clean async/await patterns throughout codebase

## Conclusion

This refactoring plan addresses the core architectural issues in the Python AI application by implementing proper async patterns throughout the codebase. The conversion from sync to async will significantly improve performance, scalability, and maintainability while maintaining compatibility with existing functionality.

The phased approach ensures minimal disruption to existing functionality while providing clear rollback paths if issues arise. The end result will be a production-ready async application capable of handling high concurrent loads efficiently.