# Python App Features

This file details the implemented and planned features specific to the Python AI Core component. It focuses on the media processing pipeline, AI integrations, and supporting utilities. Features are listed with status, dependencies, and links for traceability.

Status legend:
- **Done**: Implemented, tested, and stable.
- **In Progress**: Being developed.
- **Planned**: Scheduled for future updates.
- **Backlog**: Conceptual or low priority.

Use Markdown tables for clarity. Each feature includes a brief description, key dependencies (libraries/modules), acceptance criteria, and relevant links.

## Implemented Features

| Feature | Description | Dependencies | Acceptance Criteria | Status | Links |
|---------|-------------|--------------|---------------------|--------|-------|
| Audio Extraction | Extracts audio tracks from video files for further processing. Uses FFmpeg to handle various formats (MP4, AVI, etc.). | ffmpeg-python, PyAV, core/audio/extract.py | - Supports input: MP4/AVI/MOV/MKV/WebM.<br>- Outputs WAV/MP3 temp files.<br>- Handles multi-track audio.<br>- Error if no audio track.<br>- Time: <5s for 10min video. | Done | [core/audio/extract.py](app/core/audio/extract.py), [Video Processor](app/video_processor.py) |
| Vocal Separation | Optional isolation of vocals from background music/noise to improve transcription accuracy. Uses MDX-Net models. | audio-separator, core/audio/separator.py, torch (GPU opt) | - Toggle via config: enabled/false.<br>- Inputs: Extracted audio.<br>- Outputs: Vocals.wav, Instrumental.wav.<br>- Accuracy: >90% separation score.<br>- Fallback to full audio if disabled.<br>- GPU acceleration if available. | Done | [core/audio/separator.py](app/core/audio/separator.py), [Config Schema](app/models.py) |
| Speech-to-Text Transcription | Generates timed subtitles from audio using multiple ASR backends: local Whisper (faster-whisper), Groq API, AssemblyAI. Supports language detection. | faster-whisper (local), groq/openai (API), assemblyai-sdk, core/transcribe/main.py | - Backends selectable via config.<br>- Models: base/small/medium/large-v3.<br>- Outputs: JSON with segments (text, start/end time, lang).<br>- Supports 50+ languages.<br>- WER <10% on clean audio.<br>- Async processing. | Done | [core/transcribe/](app/core/transcribe/), [utils/lang.py](app/core/utils/lang.py) for languages |
| LLM Enhancement | Post-processes transcripts to fix grammar, add punctuation, speaker labels, and improve readability using LLMs. | openai, google-generativeai (via OpenRouter), core/llm/enhance.py | - Toggle: enabled/false in config.<br>- Prompts customizable.<br>- Backends: OpenAI GPT, Gemini.<br>- Outputs: Enhanced JSON/SRT.<br>- Preserves timing.<br>- Handles context input from user. | Done | [core/llm/enhance.py](app/core/llm/enhance.py), [base.py](app/core/llm/base.py) |
| Subtitle Translation | Translates enhanced subtitles to target languages while maintaining timing and context. LLM-based for natural flow. | Same as Enhancement, core/llm/translate.py | - Target lang in config (e.g., "es").<br>- Bilingual output if needed.<br>- Accuracy: BLEU score >0.8.<br>- Supports chained: Enhance → Translate.<br>- Fallback to original if fails. | Done | [core/llm/translate.py](app/core/llm/translate.py), [utils.py](app/core/llm/utils.py) |
| Subtitle Rendering | Creates final outputs: burned-in video (FFmpeg overlay) or soft subs (SRT/VTT embedding). Custom fonts, position, style. | ffmpeg-python, core/renderer/main.py, core/renderer/burn.py/soft.py | - Modes: burn/soft.<br>- Config: font (name/size/color/opacity), position (bottom-center etc.).<br>- Validates fonts via core/renderer/fonts/.<br>- Outputs: MP4 with subs, sidecar files.<br>- Handles RTL languages. | Done | [core/renderer/](app/core/renderer/), [fonts/config.py](app/core/renderer/fonts/config.py) |
| Artifact Management | Generates, stores, and uploads multiple artifacts (transcripts, videos, audio) to S3; tracks metadata. | boto3 (AWS), artifacts.py, core/utils/clean_files.py | - Formats: SRT/VTT/JSON/MP4/MP3.<br>- Auto-upload via signed URLs.<br>- Cleanup temps post-upload.<br>- DB update via callbacks.<br>- Size limits per artifact. | Done | [artifacts.py](app/artifacts.py), [S3 Integration](app/callback.py) |
| Progress Callbacks | Sends real-time updates to backend during pipeline steps. | httpx (async), callback.py, core/utils/progress_tracker.py | - POST to /callback/progress with status/progress/step.<br>- Error callbacks if step fails.<br>- Retries on network failure.<br>- Integrates with all pipeline stages. | Done | [callback.py](app/callback.py), [Backend Callbacks](backend/README.md#callback-endpoints-internal) |

## Planned Features

Future enhancements to expand the AI core's capabilities.

| Feature | Description | Dependencies | Acceptance Criteria | Status | Links/Notes |
|---------|-------------|--------------|---------------------|--------|-------------|
| Additional ASR Backends | Integrate Azure Cognitive Services and Deepgram for higher accuracy/cloud options. | azure-ai-speech, deepgram-sdk, new module in transcribe/ | - Configurable backend selection.<br>- Comparable WER/performance.<br>- API key support.<br>- Fallback chaining. | Planned | Extend [transcribe/main.py](app/core/transcribe/main.py); Q1 2026 |
| Advanced Rendering Options | Support ASS/SSA for styled subs, animations, multiple lines; video clipping. | ffmpeg filters, pysubs2 library | - Config for styles (bold, italics).<br>- Output ASS files.<br>- Clip generation for segments.<br>- UI toggle in frontend. | Planned | Enhance [renderer/burn.py](app/core/renderer/burn.py); Depends on frontend config |
| On-Device Processing | Edge computing for mobile/small files using ONNX Whisper. | onnxruntime, whisper-onnx | - Local fallback for <10MB files.<br>- No API keys needed.<br>- CPU-only optimized. | Backlog | New module; Privacy-focused |
| Custom LLM Prompts | User-defined prompts for enhancement/translation; template system. | Pydantic for prompt validation | - Config field for custom prompts.<br>- Sanitization to prevent injection.<br>- Examples in docs. | Planned | Update [llm/enhance.py](app/core/llm/enhance.py); Q2 2026 |
| Performance Monitoring | Integrate Prometheus metrics for pipeline steps, model latencies. | prometheus-client | - Expose /metrics endpoint.<br>- Track GPU/CPU usage.<br>- Alerts for slow steps. | Backlog | For ops; Integrate with backend analytics |

## Dependencies Overview

- **Core Libs**: fastapi, uvicorn, pydantic (API/validation).
- **Media/AI**: ffmpeg-python, faster-whisper, audio-separator, openai, google-generativeai, boto3.
- **Utils**: httpx, asyncio, structlog (logging), python-dotenv.
- **Dev**: pytest, black, mypy.

See [requirements.txt](app/requirements.txt) for versions. GPU deps optional (torch+cuda).

## Acceptance Criteria Guidelines

- All features: Unit tests (pytest) with >80% coverage; integration with E2E [test_e2e_workflow.py](../tests/test_e2e_workflow.py).
- Performance: Process 10min video in <5min on GPU.
- Reliability: Handle failures gracefully (e.g., API timeouts → fallback).
- Docs: Update README/code comments for new features.

Track in GitHub Issues. For implementation, see [Contributing](app/README.md#contributing).

---
*Last Updated: 2025-09-13*