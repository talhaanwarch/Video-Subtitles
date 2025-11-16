#!/bin/bash

curl -X POST http://localhost:8001/transcribe/path \
  -H "Content-Type: application/json" \
  -d '{
    "video_path": "/home/talha/Videos/chinese_test.mp4",
    "config": {
      "video": {"input_language": "zh"},
      "audio": {"separation": {"enabled": true}},
      "asr": {"backend": "local_whisper"},
      "subtitles": {"enabled": true, "mode": "burn"},
      "llm": {
        "enhancer": {"enabled": true},
        "translator": {"enabled": false, "target_language": "urdu"}
      }
    }
  }'