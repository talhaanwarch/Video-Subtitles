#!/bin/bash


# test local whisper
curl -X POST http://localhost:8001/transcribe/path \
  -H "Content-Type: application/json" \
  -d '{
    "video_path": "/home/talha/Downloads/5_min_tr_Test.mp4",
    "config": {
      "video": {"input_language": "tr"},
      "audio": {"separation": {"enabled": false}},
      "asr": {"backend": "groq_whisper"},
      "subtitles": {"enabled": true, "mode": "burn"},
      "llm": {
        "enhancer": {"enabled": false},
        "translator": {"enabled": true, "target_language": "urdu"}
      }
    }
  }'