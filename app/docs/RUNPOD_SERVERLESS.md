# RunPod Deployment Guide

This guide covers deploying the Video Subtitle Processing app to RunPod serverless platform.

## 🚀 Deployment Steps

### 1. Build the Docker Image
```bash
docker build --platform linux/amd64 -t talhaanwar/runpod-video-subtitles:latest .
```

### 2. Test Locally (Optional)
```bash
docker run -it talhaanwar/runpod-video-subtitles:latest
```

### 3. Push to DockerHub
```bash
docker login
docker push talhaanwar/runpod-video-subtitles:latest
```

### 4. Deploy on RunPod
- Go to [RunPod Console](https://www.runpod.io/console/serverless)
- Create a new serverless endpoint
- Use Docker image: `talhaanwar/runpod-video-subtitles:latest`
- Set appropriate GPU/CPU configuration
- Configure environment variables if needed

## 📡 API Usage

### Endpoint URL Format
```
https://api.runpod.ai/v2/{your-endpoint-id}/run
```

### Authentication
Include your RunPod API key in headers:
```
Authorization: Bearer {your-runpod-api-key}
```

### Request Format

#### Basic Video Processing
```bash
curl -X POST "https://api.runpod.ai/v2/{your-endpoint-id}/run" \
  -H "Authorization: Bearer {your-runpod-api-key}" \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "video_id": "unique_video_001",
      "video_url": "https://example.com/video.mp4",
      "config": {
        "video": {"input_language": "en"},
        "audio": {"separation": {"enabled": false}},
        "asr": {
          "backend": "local_whisper",
          "whisper_model": "base"
        },
        "subtitles": {
          "enabled": true,
          "mode": "burn",
          "font_size": 30
        }
      }
    }
  }'
```

#### With LLM Enhancement
```bash
curl -X POST "https://api.runpod.ai/v2/{your-endpoint-id}/run" \
  -H "Authorization: Bearer {your-runpod-api-key}" \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "video_id": "enhanced_video_001",
      "video_url": "https://example.com/video.mp4",
      "config": {
        "asr": {"backend": "local_whisper", "whisper_model": "large-v3"},
        "llm": {
          "backend": "openrouter",
          "model": "google/gemini-2.0-flash-001",
          "enhancer": {"enabled": true}
        },
        "api": {
          "openrouter_api_key": "your-openrouter-key"
        }
      }
    }
  }'
```

#### With Translation
```bash
curl -X POST "https://api.runpod.ai/v2/{your-endpoint-id}/run" \
  -H "Authorization: Bearer {your-runpod-api-key}" \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "video_id": "translated_video_001",
      "video_url": "https://example.com/video.mp4",
      "config": {
        "llm": {
          "translator": {
            "enabled": true,
            "target_language": "urdu"
          }
        },
        "api": {
          "openrouter_api_key": "your-openrouter-key"
        }
      }
    }
  }'
```

## 🔧 JavaScript/Node.js Example

```javascript
const runpodApiKey = 'your-runpod-api-key';
const endpointId = 'your-endpoint-id';

async function processVideo(videoId, videoUrl, config = {}) {
  const response = await fetch(`https://api.runpod.ai/v2/${endpointId}/run`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${runpodApiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      input: {
        video_id: videoId,
        video_url: videoUrl,
        config: {
          video: { input_language: 'en' },
          asr: { backend: 'local_whisper', whisper_model: 'base' },
          subtitles: { enabled: true, mode: 'burn' },
          ...config
        }
      }
    })
  });

  const result = await response.json();
  return result;
}

// Usage
processVideo('my_video_123', 'https://example.com/video.mp4')
  .then(result => console.log(result))
  .catch(error => console.error(error));
```

## 🐍 Python Example

```python
import requests
import json

def process_video(video_id, video_url, config=None):
    if config is None:
        config = {}
    
    url = f"https://api.runpod.ai/v2/{endpoint_id}/run"
    headers = {
        'Authorization': f'Bearer {runpod_api_key}',
        'Content-Type': 'application/json'
    }
    
    payload = {
        "input": {
            "video_id": video_id,
            "video_url": video_url,
            "config": {
                "video": {"input_language": "en"},
                "asr": {"backend": "local_whisper", "whisper_model": "base"},
                "subtitles": {"enabled": True, "mode": "burn"},
                **config
            }
        }
    }
    
    response = requests.post(url, headers=headers, json=payload)
    return response.json()

# Usage
result = process_video('my_video_123', 'https://example.com/video.mp4')
print(result)
```

## 📊 Response Format

### Success Response
```json
{
  "status": "success",
  "message": "Video processing completed for video_id_123",
  "video_id": "video_id_123",
  "artifacts_created": 5,
  "artifacts": [
    {
      "filename": "subtitles.srt",
      "size": 2048,
      "path": "/tmp/subtitle_processing/video_id_123/subtitles.srt"
    }
  ]
}
```

### Error Response
```json
{
  "error": "Processing failed: Invalid video URL"
}
```

## ⚙️ Configuration Options

### ASR Backends
- `local_whisper` - Uses Whisper locally (default)
- `groq_whisper` - Uses Groq's Whisper API
- `assemblyai` - Uses AssemblyAI

### LLM Features
- **Enhancement**: Improve subtitle quality and formatting
- **Translation**: Translate subtitles to different languages
- **Summary**: Generate video summaries

### Subtitle Modes
- `burn` - Burn subtitles into video (default)
- `soft` - Generate separate subtitle files

## 🔑 Environment Variables

Set these in RunPod if using external APIs:
- `GROQ_API_KEY` - For Groq Whisper
- `OPENAI_API_KEY` - For OpenAI models  
- `OPENROUTER_API_KEY` - For OpenRouter models
- `ASSEMBLYAI_API_KEY` - For AssemblyAI
- `TEMP_DIR` - Processing directory (default: `/tmp/subtitle_processing`)

## 🚨 Troubleshooting

### Common Issues
1. **Missing API Keys**: Ensure API keys are provided in config.api
2. **Invalid Video URL**: Check video URL is accessible
3. **Memory Issues**: Use smaller Whisper models for limited memory
4. **Timeout**: Large videos may need longer timeout settings

### Debug Mode
Add to your request for more detailed logging:
```json
{
  "input": {
    "video_id": "debug_video",
    "video_url": "...",
    "config": {
      "debug": true
    }
  }
}
```

## 📝 Notes

- The handler processes videos asynchronously
- Artifacts are temporarily stored during processing
- Use appropriate GPU instances for faster processing
- Consider video size and processing complexity for timeout settings
