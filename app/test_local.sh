#!/bin/bash

curl -X POST http://localhost:8001/transcribe/path \
  -H "Content-Type: application/json" \
  -d '{
    "video_path": "/media/talha/work/projects/Video-Subtitles/videos/benchmark.mp4",
    "config": {
      "video": {"input_language": null},
      "audio": {"separation": {"enabled": false}},
      "asr": {"backend": "local_whisper"},
      "subtitles": {"enabled": true, "mode": "burn"},
      "llm": {
        "enhancer": {"enabled": false},
        "translator": {"enabled": true, "target_language": "english"}
      }
    }
  }'