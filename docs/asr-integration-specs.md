# ASR Integration Specifications: GROQ and AssemblyAI

## Overview

This document specifies the integration of GROQ and AssemblyAI ASR (Automatic Speech Recognition) services as alternatives to the current local Whisper model implementation in the Video-Subtitles project.

## Current Architecture Analysis

### Existing Implementation
- **Current ASR Backend**: `local_whisper` using `faster-whisper` library
- **Configuration Model**: `ASRConfig` with `backend` and `whisper_model` fields
- **Output Format**: Standardized JSON with language detection and timestamped segments
- **API Keys**: `groq_api_key` already exists in `APIConfig` model
- **Processing Flow**: Audio → ASR → Subtitle Generation → Enhancement/Translation

### Current Data Structure
```python
{
    "language": "en",
    "segments": [
        {
            "start": 0.0,
            "end": 5.2,
            "text": "Hello, this is a sample transcript."
        }
    ]
}
```

## Integration Requirements

### 1. Configuration Updates

#### ASRConfig Model Extensions
```python
class ASRConfig(BaseModel):
    backend: Optional[str] = 'local_whisper'  # 'local_whisper' | 'groq' | 'assemblyai'
    whisper_model: Optional[str] = 'large-v3'  # For local_whisper only
    
    # GROQ-specific settings
    groq_model: Optional[str] = 'whisper-large-v3'
    
    # AssemblyAI-specific settings
    assemblyai_model: Optional[str] = 'best'
    language_detection: Optional[bool] = True
    speaker_labels: Optional[bool] = False
    punctuate: Optional[bool] = True
    format_text: Optional[bool] = True
```

#### APIConfig Model Extensions
```python
class APIConfig(BaseModel):
    groq_api_key: Optional[str] = ''  # Already exists
    openai_api_key: Optional[str] = ''  # Already exists
    openrouter_api_key: Optional[str] = ''  # Already exists
    assemblyai_api_key: Optional[str] = ''  # New addition
```

### 2. Implementation Structure

#### File Organization
```
app/core/subtitles/
├── __init__.py
├── local_whisper.py      # Existing
├── groq_whisper.py       # New
├── assemblyai.py         # New
├── factory.py            # New - ASR factory pattern
└── utils.py              # Existing
```

#### ASR Factory Pattern
```python
# app/core/subtitles/factory.py
from typing import Dict, Any, Callable
from pathlib import Path
from models import ASRConfig

async def get_asr_handler(config: ASRConfig) -> Callable:
    """Factory function to return appropriate ASR handler"""
    handlers = {
        'local_whisper': local_whisper.generate_subtitles,
        'groq': groq_whisper.generate_subtitles,
        'assemblyai': assemblyai.generate_subtitles
    }
    
    if config.backend not in handlers:
        raise ValueError(f"Unsupported ASR backend: {config.backend}")
    
    return handlers[config.backend]
```

### 3. GROQ Integration Specification

#### API Details
- **Endpoint**: GROQ's Whisper API endpoint
- **Supported Models**: 
  - `whisper-large-v3` (recommended)
  - `distil-whisper-large-v3-en` (English-optimized, faster)
- **Input**: Audio files (MP3, MP4, M4A, WAV, WebM)
- **Max File Size**: 25MB
- **Response Time**: ~2-10 seconds for typical files

#### Implementation (`groq_whisper.py`)
```python
from groq import Groq
from pathlib import Path
from typing import Dict, Any
import os
from core.subtitles.utils import save_subtitles

async def generate_subtitles(audio_path: Path, work_dir: Path, config: ASRConfig, api_config: APIConfig) -> tuple[Path, Path]:
    """Generate subtitles using GROQ's Whisper API"""
    
    if not api_config.groq_api_key:
        raise ValueError("GROQ API key is required")
    
    client = Groq(api_key=api_config.groq_api_key)
    
    with open(audio_path, "rb") as file:
        transcription = client.audio.transcriptions.create(
            file=(audio_path.name, file.read()),
            model=config.groq_model or "whisper-large-v3",
            response_format="verbose_json",
            language=config.language if hasattr(config, 'language') else None,
            timestamp_granularities=["segment"]
        )
    
    # Convert GROQ response to standard format
    segments = []
    for segment in transcription.segments:
        segments.append({
            "start": float(segment.start),
            "end": float(segment.end),
            "text": segment.text.strip()
        })
    
    subtitles_data = {
        "language": transcription.language,
        "segments": segments
    }
    
    return await save_subtitles(subtitles_data, work_dir)

def _validate_audio_file(audio_path: Path) -> None:
    """Validate audio file for GROQ requirements"""
    if audio_path.stat().st_size > 25 * 1024 * 1024:  # 25MB limit
        raise ValueError("Audio file exceeds GROQ's 25MB limit")
    
    supported_formats = {'.mp3', '.mp4', '.m4a', '.wav', '.webm'}
    if audio_path.suffix.lower() not in supported_formats:
        raise ValueError(f"Unsupported format: {audio_path.suffix}")
```

#### Error Handling
- **Rate Limiting**: Implement exponential backoff
- **File Size**: Pre-validation and chunking for large files
- **API Errors**: Graceful fallback to local Whisper
- **Network Issues**: Retry mechanism with timeout

### 4. AssemblyAI Integration Specification

#### API Details
- **Endpoint**: AssemblyAI's Speech-to-Text API
- **Supported Models**: 
  - `best` (highest accuracy)
  - `nano` (fastest, lower accuracy)
- **Input**: Audio URLs or uploaded files
- **Features**: Speaker diarization, auto-punctuation, language detection
- **Processing**: Asynchronous (upload → poll → results)

#### Implementation (`assemblyai.py`)
```python
import assemblyai as aai
from pathlib import Path
from typing import Dict, Any
import time
import asyncio
from core.subtitles.utils import save_subtitles

async def generate_subtitles(audio_path: Path, work_dir: Path, config: ASRConfig, api_config: APIConfig) -> tuple[Path, Path]:
    """Generate subtitles using AssemblyAI"""
    
    if not api_config.assemblyai_api_key:
        raise ValueError("AssemblyAI API key is required")
    
    aai.settings.api_key = api_config.assemblyai_api_key
    
    # Configure transcription settings
    transcription_config = aai.TranscriptionConfig(
        audio_start_from=0,
        audio_end_at=None,
        language_detection=getattr(config, 'language_detection', True),
        speaker_labels=getattr(config, 'speaker_labels', False),
        punctuate=getattr(config, 'punctuate', True),
        format_text=getattr(config, 'format_text', True),
        language_code=getattr(config, 'language', None) if not getattr(config, 'language_detection', True) else None
    )
    
    # Upload and transcribe
    transcriber = aai.Transcriber(config=transcription_config)
    transcript = transcriber.transcribe(str(audio_path))
    
    # Poll for completion
    while transcript.status in [aai.TranscriptStatus.queued, aai.TranscriptStatus.processing]:
        await asyncio.sleep(1)
        transcript = transcriber.get_transcript(transcript.id)
    
    if transcript.status == aai.TranscriptStatus.error:
        raise Exception(f"AssemblyAI transcription failed: {transcript.error}")
    
    # Convert to standard format
    segments = []
    for utterance in transcript.utterances:
        segments.append({
            "start": float(utterance.start / 1000),  # Convert ms to seconds
            "end": float(utterance.end / 1000),
            "text": utterance.text.strip()
        })
    
    subtitles_data = {
        "language": transcript.language_code,
        "segments": segments
    }
    
    return await save_subtitles(subtitles_data, work_dir)
```

#### Features to Leverage
- **Speaker Diarization**: When enabled, include speaker labels in segments
- **Auto-Punctuation**: Improve subtitle readability
- **Language Detection**: Automatic language identification
- **Confidence Scores**: Filter low-confidence segments

### 5. Integration Points

#### Main Processing Pipeline Updates
```python
# app/video_processor.py (modifications)
from core.subtitles.factory import get_asr_handler

async def process_subtitles(self, audio_path: Path, work_dir: Path) -> tuple[Path, Path]:
    """Generate subtitles using configured ASR backend"""
    
    asr_handler = await get_asr_handler(self.config.asr)
    
    # Pass both ASR config and API config for cloud services
    if self.config.asr.backend in ['groq', 'assemblyai']:
        return await asr_handler(audio_path, work_dir, self.config.asr, self.config.api)
    else:
        # Local whisper doesn't need API config
        return await asr_handler(audio_path, work_dir)
```

#### Configuration Validation
```python
def validate_asr_config(config: ProcessingConfig) -> None:
    """Validate ASR configuration before processing"""
    
    if config.asr.backend == 'groq':
        if not config.api.groq_api_key:
            raise ValueError("GROQ API key required for groq backend")
    
    elif config.asr.backend == 'assemblyai':
        if not config.api.assemblyai_api_key:
            raise ValueError("AssemblyAI API key required for assemblyai backend")
    
    elif config.asr.backend == 'local_whisper':
        # No API key required, but validate model availability
        pass
    
    else:
        raise ValueError(f"Unsupported ASR backend: {config.asr.backend}")
```

### 6. Performance Considerations

#### Speed Comparison
- **Local Whisper**: 0.1-0.3x realtime (GPU), 0.05-0.1x (CPU)
- **GROQ**: 5-15x realtime (very fast)
- **AssemblyAI**: 1-3x realtime (fast)

#### Cost Analysis
- **Local Whisper**: Free (hardware costs)
- **GROQ**: ~$0.111 per hour of audio
- **AssemblyAI**: ~$0.37-$0.65 per hour of audio

#### Quality Trade-offs
- **Local Whisper**: High accuracy, full control
- **GROQ**: High accuracy, very fast
- **AssemblyAI**: High accuracy, additional features (speakers, punctuation)

### 7. Error Handling & Fallbacks

#### Fallback Chain
1. Primary ASR backend (user configured)
2. Local Whisper (if available and different from primary)
3. Error notification to user

#### Common Error Scenarios
- **API Rate Limits**: Implement queue and retry logic
- **Network Timeouts**: Fallback to local processing
- **Invalid API Keys**: Clear error messages
- **Unsupported Formats**: Audio conversion pipeline
- **Large Files**: Chunking strategy for cloud services

### 8. Testing Strategy

#### Unit Tests
- Mock API responses for each service
- Test error handling scenarios
- Validate output format consistency

#### Integration Tests
- End-to-end processing with each backend
- Configuration validation
- Fallback mechanism testing

#### Performance Tests
- Speed benchmarks across backends
- Memory usage comparison
- Concurrent processing tests

### 9. Migration Path

#### Phase 1: Core Integration
1. Implement GROQ integration
2. Add configuration options
3. Update factory pattern

#### Phase 2: AssemblyAI Integration
1. Implement AssemblyAI integration
2. Add advanced features (speaker labels)
3. Performance optimization

#### Phase 3: Enhancement
1. Fallback mechanisms
2. Advanced configuration options
3. Performance monitoring

### 10. Documentation Updates

#### User Documentation
- Configuration examples for each backend
- Performance comparison guide
- Troubleshooting common issues

#### API Documentation
- Updated configuration schemas
- New endpoint behaviors
- Migration guide from local-only setup

## Implementation Priority

1. **High Priority**: GROQ integration (fastest performance gain)
2. **Medium Priority**: AssemblyAI integration (additional features)
3. **Low Priority**: Advanced features and optimizations

This specification provides a comprehensive roadmap for integrating both GROQ and AssemblyAI ASR services while maintaining backward compatibility with the existing local Whisper implementation.