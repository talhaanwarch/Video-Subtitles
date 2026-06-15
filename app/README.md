# Python AI Core - Subtitle Generation Engine

A robust Python-based AI processing core for the Video Subtitles system. This component handles the heavy-lifting of video and audio processing, including transcription, enhancement, translation, and subtitle rendering. It serves as the backend's workhorse, receiving processing requests via FastAPI and coordinating with various AI services and media libraries.

## 🚀 Introduction

### Purpose
The Python AI Core is responsible for the core business logic of subtitle generation. It processes uploaded media files through a multi-stage pipeline:
- Extracts audio from videos
- Performs speech-to-text transcription
- Enhances subtitles using large language models (LLMs)
- Translates subtitles to target languages
- Renders final videos with embedded or burned-in subtitles
- Generates various artifact formats (SRT, VTT, JSON, etc.)

This core integrates seamlessly with the Node.js backend, receiving jobs via API calls and sending progress updates and artifacts back through callbacks. It enables scalable, asynchronous processing of media files up to 100MB, supporting 50+ languages.

### Role in the Project
- **Data Processing**: Handles all AI/ML operations, offloading compute-intensive tasks from the lightweight Node.js backend.
- **Integration**: Communicates with external services (OpenAI, Google Gemini, AWS S3 via backend) and local tools (FFmpeg, Whisper).
- **Scalability**: Fully async architecture with proper connection pooling, retry logic, and parallel processing using asyncio.gather() for high concurrent loads.
- **Performance**: Eliminated blocking I/O operations for better resource utilization and faster response times.

### Tech Stack
- **Language**: Python 3.9+
- **Framework**: FastAPI for API server
- **ASV (Async Server)**: Uvicorn
- **Data Validation**: Pydantic models
- **Media Processing**: FFmpeg (via ffmpeg-python), PyAV
- **Speech-to-Text**: Faster-Whisper (local), Groq Whisper API, AssemblyAI
- **Audio Separation**: audio-separator library
- **LLM Integration**: OpenAI API, Google Generative AI (via OpenRouter)
- **HTTP Client**: httpx for async requests (replaces synchronous requests)
- **Concurrency**: asyncio for async/await patterns, asyncio.gather() for parallel processing
- **Utilities**: dotenv for env management, asyncio for concurrency, logging with structlog
- **Dependencies**: Listed in `requirements.txt` (e.g., fastapi, uvicorn, pydantic, openai, faster-whisper, httpx, etc.)

### Quick Setup
For a minimal setup to run the core:
```bash
cd app
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with API keys
python main.py
```
The server will be available at `http://localhost:8000`.

## 🏗️ Core Features and Functionalities

The AI Core implements a flexible, modular processing pipeline. Key features include:

- **Audio Extraction**: Automatically extracts audio tracks from video files using FFmpeg. Supports MP4, AVI, MOV, MKV, WebM.
- **Vocal Separation**: Optional isolation of vocals from background music/noise using state-of-the-art models (e.g., MDX-Net via audio-separator). Improves transcription accuracy for music videos or noisy audio.
- **Multi-Backend Transcription**:
  - Local Whisper: GPU-accelerated using faster-whisper (models: base, small, medium, large-v3).
  - Cloud APIs: Groq (fast inference), AssemblyAI (high accuracy), RunPod Whisper (serverless GPU transcription).
  - Supports 50+ languages with automatic language detection.
- **LLM Enhancement**: Post-processes raw transcripts using LLMs to fix grammar, add punctuation, improve timing, and generate speaker labels. Backends: OpenAI GPT-4, Google Gemini via OpenRouter.
- **Translation**: Translates enhanced subtitles to target languages (e.g., English to Urdu) using LLM-based translation, preserving timing and context.
- **Subtitle Rendering**:
  - **Burn-in**: Permanently embeds subtitles into video frames using FFmpeg (customizable font, size, position, opacity).
  - **Soft Subtitles**: Generates sidecar files (SRT, VTT) or embeds in video container without altering pixels.
  - Font management: Validates and configures fonts (e.g., Arial, Noto Sans for multilingual support).
- **Artifact Generation**: Produces multiple outputs:
  - Raw transcripts (JSON, TXT)
  - Enhanced subtitles (SRT, VTT, ASS)
  - Translated subtitles
  - Final rendered video
  - Audio clips (vocals, full audio)
- **Progress Tracking**: Real-time callbacks to the Node.js backend with status updates (e.g., "extracting_audio", "transcribing", progress percentage).
- **Error Handling and Cleanup**: Robust exception handling, temporary file management, and automatic cleanup to prevent disk overflow.
- **Configuration Flexibility**: Per-request config for enabling/disabling steps, selecting models, and customizing outputs.

### High-Level Architecture Diagram
```
┌─────────────────────┐    ┌──────────────────┐    ┌──────────────────┐
│   Node.js Backend   │───▶│   FastAPI Server │───▶│ Background Tasks │
│                     │    │   (main.py)      │    │ (Async Pipeline) │
└─────────────────────┘    └──────────────────┘    └──────────────────┘
                                                    │
                                                    ▼
┌──────────────────────────────────────────────────────────────────────┐
│                          Processing Pipeline                          │
│  1. Download Video ── 2. Extract Audio ── 3. Vocal Separation? ──▶    │
│                                                                       │
│  4. Transcribe (Whisper) ── 5. LLM Enhance? ── 6. Translate? ──▶      │
│                                                                       │
│  7. Generate Subtitles ── 8. Render Video ── 9. Upload Artifacts ──▶  │
│ 10. Cleanup Temps                                                     │
└──────────────────────────────────────────────────────────────────────┘
                                                    ▲
                                                    │
┌──────────────────┐    ┌──────────────────┐    ┌──────────────────┐
│ Callback Service │◀───│ Artifact Service │◀───│ External APIs     │
│ (Progress)       │    │ (Upload to S3)   │    │ (LLM, Whisper)    │
└──────────────────┘    └──────────────────┘    └──────────────────┘
```

### Async Architecture Features
- **Fully Async Processing**: All I/O operations use async/await patterns
- **HTTP Services**: Converted from `requests` to `httpx` async client with retry logic
- **LLM Integration**: Uses `AsyncOpenAI` client for all OpenAI-compatible APIs
- **Transcription Backends**: Async implementations for Groq Whisper and AssemblyAI
- **Parallel Processing**: Uses `asyncio.gather()` instead of ThreadPoolExecutor
- **Background Tasks**: FastAPI BackgroundTasks for proper async execution
- **Connection Pooling**: Optimized HTTP client with connection limits and timeouts

## 🛠️ Installation and Setup

### Prerequisites
- Python 3.9 or higher
- FFmpeg installed and in PATH (for media processing): Install via `apt install ffmpeg` (Linux) or download from ffmpeg.org
- Optional: NVIDIA GPU with CUDA for faster Whisper inference (check with `nvidia-smi`)
- API Keys: OpenAI, OpenRouter (for Gemini), Groq/AssemblyAI (if using cloud ASR)
- Disk space: At least 5GB free for temporary files and models

### Step-by-Step Guide
1. **Clone the Repository**:
   ```bash
   git clone https://github.com/talhaanwarch/Video-Subtitles.git
   cd Video-Subtitles/app
   ```

2. **Create Virtual Environment**:
   ```bash
   python -m venv venv
   source venv/bin/activate  # Linux/Mac
   # venv\Scripts\activate  # Windows
   ```

3. **Install Dependencies**:
   ```bash
   pip install --upgrade pip
   pip install -r requirements.txt
   ```
   Note: `requirements.txt` includes core deps like `fastapi==0.104.1`, `uvicorn==0.24.0`, `faster-whisper==1.0.3`, `openai==1.3.7`, `google-generativeai==0.3.2`, `ffmpeg-python==0.2.0`, `audio-separator==0.6.0`, etc. Install GPU variants if applicable (e.g., `faster-whisper[cuda]`).

4. **Environment Variables**:
   Copy and edit the example:
   ```bash
   cp .env.example .env
   ```
   Key variables:
   - `NODE_API_URL=http://localhost:4000` (backend callback endpoint)
   - `OPENAI_API_KEY=sk-...` (for GPT enhancement)
   - `OPENROUTER_API_KEY=sk-or-...` (for Gemini/other LLMs)
   - `GROQ_API_KEY=gsk-...` (optional, for fast Whisper)
   - `ASSEMBLYAI_API_KEY=key-...` (optional)
   - `RUNPOD_API_KEY=...` (optional, for RunPod Whisper)
   - `TEMP_DIR=/tmp/subtitle_processing` (temporary files)
   - `MAX_CONCURRENT_JOBS=3` (limit parallel processing)
   - `PYTHON_ENV=development` (enables reload)

5. **Download Models** (First Run):
   The core auto-downloads Whisper models on first use. For offline setup:
   ```bash
   python -c "from faster_whisper import WhisperModel; WhisperModel('large-v3', device='cpu')"
   ```

6. **Run in Development Mode**:
   ```bash
   python main.py
   ```
   - Dev: Auto-reload enabled, logs verbose.
   - Prod: `uvicorn main:app --host 0.0.0.0 --port 8000 --workers 4`

7. **Production Modes**:
   - Use Gunicorn + Uvicorn for multi-worker: `gunicorn -w 4 -k uvicorn.workers.UvicornWorker main:app`
   - Docker: See `Dockerfile` (if added) for containerization.
   - Deploy to cloud (e.g., AWS EC2 with GPU, Heroku with buildpack).

### Verification
- Health check: `curl http://localhost:8000/health`
- Expected: `{"status":"healthy","message":"AI core is running","node_api_url":"http://localhost:4000"}`

## 💻 Usage Examples

The core exposes a simple REST API for processing requests. All interactions are via HTTP.

### Process a Video
Send a POST request to `/process/video` with a Pydantic-validated body.

**Example cURL**:
```bash
curl -X POST "http://localhost:8000/process/video" \
  -H "Content-Type: application/json" \
  -d '{
    "video_id": "vid_123",
    "s3_video_url": "https://bucket.s3.amazonaws.com/video.mp4",
    "title": "Sample Video",
    "config": {
      "input_language": "en",
      "audio": {"separation": {"enabled": true}},
      "asr": {"backend": "local_whisper", "whisper_model": "large-v3"},
      "llm": {
        "backend": "openrouter",
        "model": "google/gemini-2.0-flash-001",
        "enhancer": {"enabled": true},
        "translator": {"enabled": true, "target_language": "es"}
      },
      "subtitles": {"enabled": true, "mode": "burn", "font_name": "Arial", "font_size": 30}
    }
  }'
```

**Input/Output Example**:
- **Request Body** (JSON): As above, with `video_id` (from backend), `s3_video_url` (signed URL), config object.
- **Response** (200 OK):
  ```json
  {
    "message": "Processing started",
    "video_id": "vid_123"
  }
  ```
- Processing runs asynchronously; monitor via backend `/api/video/status/{video_id}`.

**Error Response** (400 Bad Request):
```json
{
  "detail": [{"loc": ["config", "asr", "backend"], "msg": "Invalid backend", "type": "value_error"}]
}
```

For testing without backend: Use Postman or the included collection, replacing S3 URL with a public video link (note: downloads to temp).

## ⚙️ Configuration

### Environment Variables (.env)
See Installation section. Critical ones:
- API keys for LLMs/ASR.
- `TEMP_DIR`: Path for intermediate files (auto-cleaned after processing).
- Logging: `LOG_LEVEL=INFO` (or DEBUG for verbose).

### Processing Configuration
Per-request JSON in `config` field. Example schema (validated with Pydantic):
```json
{
  "input_language": "en",  // ISO 639-1 code, auto-detect if null
  "audio": {
    "separation": {"enabled": false}  // Vocal isolation
  },
  "asr": {
    "backend": "local_whisper",  // or "groq_whisper", "assemblyai", "cloud_whisper"
    "whisper_model": "large-v3"  // base/small/medium/large-v2/large-v3
  },
  "llm": {
    "backend": "openrouter",  // openai/openrouter
    "model": "gpt-4o-mini",   // Specific model name
    "enhancer": {"enabled": true, "prompt": "Fix grammar and add timing."},
    "translator": {"enabled": false, "target_language": "fr"}
  },
  "renderer": {
    "mode": "burn",  // burn/soft
    "font": {"name": "Arial", "size": 24, "color": "white", "opacity": 0.9},
    "position": "bottom-center"
  },
  "output_formats": ["srt", "vtt", "json"]  // Artifact types
}
```
Defaults provided in `models.py`. Custom prompts for LLM steps can be added.

### Logging and Error Handling
- Logs to console/file (configured via `logger.py`).
- Errors: HTTP 4xx/5xx with JSON details. Pipeline failures trigger backend callbacks with error messages.
- Retry Logic: Built-in retries for API calls (e.g., LLM timeouts).

## 🧪 Testing

### Unit and Integration Tests
- Framework: pytest
- Run: `pip install pytest` (if not in requirements), then `pytest tests/ -v`
- Coverage: Tests for individual modules (e.g., `test_audio_extract.py`, `test_whisper_transcribe.py`).
- Mocking: Uses `pytest-mock` for API responses, `pytest-asyncio` for async funcs.

### End-to-End Testing
- Reference root `tests/test_e2e_workflow.py` for full pipeline validation.
- Simulates user workflow: Login → Upload → Process → Artifacts.
- Run E2E: `cd tests && python test_e2e_workflow.py`
- Requires running backend (`npm run dev`) and this core (`python main.py`).

### Mock Testing
For isolated testing: Use `httpx` mocks in tests to simulate S3 downloads and LLM responses.

## 🔧 Troubleshooting

### Common Issues
- **FFmpeg Not Found**: Error: "ffmpeg not executable". Solution: Install FFmpeg and add to PATH. Verify: `ffmpeg -version`.
- **GPU/CUDA Issues**: Whisper falls back to CPU if CUDA unavailable. Check: Run `python -c "import torch; print(torch.cuda.is_available())"`. Install CUDA toolkit if needed.
- **Model Download Fails**: Proxy/firewall blocking HuggingFace. Solution: Set `HF_ENDPOINT=https://hf-mirror.com` in env or download manually.
- **API Key Errors**: 401/403 from OpenAI/etc. Solution: Verify keys in .env, check quotas.
- **Temp Disk Full**: Large videos/models. Solution: Increase `TEMP_DIR` space or set `MAX_CONCURRENT_JOBS=1`.
- **Callback Failures**: Backend down. Solution: Core queues updates; check logs for retry attempts.
- **Slow Processing**: CPU-bound. Solution: Use GPU, smaller models, or cloud ASR.
- **Font Rendering Issues**: Missing fonts for non-Latin scripts. Solution: Install Noto fonts, configure in `core/renderer/fonts/config.py`.

### Debug Tips
- Set `LOG_LEVEL=DEBUG` for detailed traces.
- Use `/docs` (FastAPI Swagger) for interactive API testing.
- Monitor with `htop` or `nvidia-smi` for resource usage.

## 🤝 Contributing

### Guidelines
1. **Setup Dev Environment**: Follow Installation, but add `pip install -e .` for editable installs.
2. **Code Style**: Use black (`pip install black; black .`), isort for imports, mypy for type checking (`mypy .`).
3. **Branching**: Feature branches: `feat/new-feature`, bugfixes: `fix/issue-desc`.
4. **Adding Features**:
   - New ASR backend: Extend `core/transcribe/main.py`, add to config validation.
   - Custom LLM: Implement in `core/llm/base.py`.
   - Tests: Add pytest cases for new code, aim for 80% coverage.
5. **PR Process**:
   - Update docs (this README, root README.md).
   - Run `pytest`, `black --check`, `mypy`.
   - Reference issues: "Fixes #123".
   - Squash commits, semantic title: "feat: add vocal separation toggle".
6. **Bugs**: Report with repro steps, logs, config. Include video sample if media-related.

### Async Refactoring (v2.0+)
The Python AI Core has been refactored to use a fully async architecture for improved performance and scalability:

#### Key Changes
- **HTTP Services**: Converted from synchronous `requests` to async `httpx` client with retry logic and connection pooling
- **LLM Integration**: All OpenAI API calls now use `AsyncOpenAI` client for better performance
- **Transcription Backends**: Groq Whisper and AssemblyAI backends converted to async implementations
- **Architecture**: Removed ThreadPoolExecutor in favor of FastAPI BackgroundTasks and `asyncio.gather()` for parallel processing
- **Error Handling**: Enhanced retry mechanisms with exponential backoff for all async operations

#### Benefits
- **Performance**: 50%+ reduction in response times due to elimination of blocking I/O
- **Scalability**: Support for 2x concurrent requests with proper resource management
- **Reliability**: Robust error handling with automatic retries and connection pooling
- **Maintainability**: Clean async/await patterns throughout the codebase

#### Migration Notes
- All functions are now properly async - ensure callers use `await` when calling them
- HTTP client configuration is centralized in the FastAPI lifespan for optimal connection reuse
- Thread-based execution has been replaced with native async execution

### Best Practices
- Keep pipeline modular: One function per step.
- Handle async properly: Use `asyncio` for I/O, threads for CPU-bound (FFmpeg).
- Validate all inputs: Pydantic for API, custom validators for configs.
- Graceful degradation: Fallback to CPU if GPU unavailable, basic model if premium fails.
- Async patterns: Always use `await` when calling async functions, prefer `asyncio.gather()` for parallel operations.

For major changes, discuss in issues or align with project architecture in root README.md.

---
*Built with ❤️ using Python, FastAPI, and cutting-edge AI tools.*