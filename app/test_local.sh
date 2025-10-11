#!/bin/bash


# test local whisper
curl -X POST http://localhost:8001/transcribe/path \
  -H "Content-Type: application/json" \
  -d '{
    "video_path": "/home/talha/Downloads/15_min_tr.mp4",
    "config": {
      "video": {"input_language": "tr"},
      "audio": {"separation": {"enabled": true}},
      "asr": {"backend": "local_whisper"},
      "subtitles": {"enabled": true, "mode": "burn"},
      "llm": {
        "enhancer": {"enabled": false},
        "translator": {"enabled": true, "target_language": "english"}
      }
    }
  }'