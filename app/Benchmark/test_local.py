import requests

url = "http://localhost:8001/transcribe/path"
data={
    "video_path": "/media/talha/work/projects/Video-Subtitles/videos/benchmark.mp4",
    "config": {
      "video": {"input_language": "en"},
      "audio": {"separation": {"enabled": True}},
      "asr": {"backend": "local_whisper"},
      "subtitles": {"enabled": False, "mode": "burn"},
      "llm": {
        "enhancer": {"enabled": False},
        "translator": {"enabled": False, "target_language": "urdu"}
      }
    }
  }
response = requests.post(url, json=data)

print(response.json())

"""
output
{'message': 'Transcription completed', 'execution_time': 11.595947504043579, 'json_path': '/media/talha/work/projects/Video-Subtitles/tmp/local_8256490b/subtitles.json', 'srt_path': '/media/talha/work/projects/Video-Subtitles/tmp/local_8256490b/subtitles.srt', 'processed_srt_path': '/media/talha/work/projects/Video-Subtitles/tmp/local_8256490b/subtitles.srt', 'final_video_path': None, 'work_dir': '/media/talha/work/projects/Video-Subtitles/tmp/local_8256490b'}
"""