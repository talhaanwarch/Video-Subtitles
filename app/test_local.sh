#!/bin/bash


# test local whisper
curl -X POST http://localhost:8001/transcribe/path \
  -H "Content-Type: application/json" \
  -d '{
    "video_path": "/home/talha/Downloads/arabnewspakistan.mp4",
    "config": {
      "video": {"input_language": "ar"},
      "audio": {"separation": {"enabled": false}},
      "asr": {"backend": "groq_whisper"},
      "subtitles": {"mode": "burn"},
      "llm": {
        "enhancer": {"enabled": false},
        "translator": {"enabled": true, "target_language": "urdu"}
      }
    }
  }'