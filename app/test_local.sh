#!/bin/bash


# test local whisper
curl -X POST http://localhost:8001/transcribe/path \
  -H "Content-Type: application/json" \
  -d '{
    "video_path": "/home/talha/Downloads/orhan_trailer.mp4",
    "config": {
      "video": {"input_language": "tr"},
      "audio": {"separation": {"enabled": false}},
      "asr": {"backend": "runpod_whisper"},
      "subtitles": {"enabled": false, "mode": "burn"},
      "llm": {
        "enhancer": {"enabled": false},
        "translator": {"enabled": false, "target_language": "urdu"}
      }
    }
  }'