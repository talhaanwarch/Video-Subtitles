import requests

url = "http://localhost:8001/transcribe/path"
data={
    "video_path": "/app/orhan_trailer.mp4",
    "config": {
      "video": {"input_language": "tr"},
      "audio": {"separation": {"enabled": True}},
      "asr": {"backend": "local_whisper"},
      "subtitles": {"enabled": True, "mode": "burn"},
      "llm": {
        "enhancer": {"enabled": False},
        "translator": {"enabled": False, "target_language": "urdu"}
      }
    }
  }
response = requests.post(url, json=data)

print(response.json())