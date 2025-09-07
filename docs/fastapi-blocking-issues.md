## FastAPI blocking during processing: root cause, fixes, and next steps

### Summary

- **Symptom**: When the Node backend triggers Python processing via `POST /process/video`, the request times out after ~30s and `GET /health` on FastAPI hangs during the initial download/processing.
- **Root cause**: The processing pipeline runs inside an async function but calls multiple blocking, CPU/GPU-heavy, and subprocess operations on the same server thread. Scheduling it as a FastAPI background task still shares the server's event loop/thread, so blocking calls starve the loop and stall `/health` and the initial response.
- **Immediate fix (implemented)**: Offload the processing pipeline to a dedicated daemon thread so FastAPI’s event loop remains responsive and the initial HTTP 200 returns immediately.
- **Long-term fix (recommended)**: Gradually replace blocking calls with proper async alternatives or isolate heavy work in threads/processes via `asyncio.to_thread`/`concurrent.futures` and async-friendly libraries.

### How to reproduce

1) Start FastAPI (activate your venv first):
```bash
cd /media/talha/work/projects/Video-Subtitles/app
source ~/venv/bin/activate
python main.py
```
2) Start Node:
```bash
cd /media/talha/work/projects/Video-Subtitles/backend
npm run dev
```
3) Follow `tests/minimal_test.md` to obtain a bearer token and upload a video. During the first seconds of processing (when Python logs show Downloading video), `GET http://localhost:8000/health` would previously hang, and Node would hit a 30s timeout on the trigger call.

### Evidence in code (blocking call sites)

- Blocking HTTP download inside the async pipeline:
```7:12:app/core/utils/download_video.py
response = requests.get(video_url, stream=True)
response.raise_for_status()

with open(video_path, 'wb') as f:
    for chunk in response.iter_content(chunk_size=8192):
        f.write(chunk)
```

- Blocking HTTP callbacks to Node (progress):
```22:26:app/callback.py
response = requests.post(
    f"{self.node_api_url}/api/callback/progress",
    json=callback_data.dict(),
    timeout=10
)
```

- Blocking artifact uploads to Node:
```28:33:app/artifacts.py
response = requests.post(
    f"{self.node_api_url}/api/callback/upload-artifact",
    files=files,
    data=data,
    timeout=300  # 5 minutes for large files
)
```

- Blocking subprocess invocations (`ffmpeg`, `ffprobe`) used by extraction and video info:
```5:9:app/core/utils/cmd.py
process = subprocess.run(
    shlex.split(command), 
    stdout=subprocess.PIPE, 
    stderr=subprocess.STDOUT
)
```

```13:17:app/core/utils/video_info.py
result = subprocess.run(cmd, capture_output=True, text=True)
if result.returncode != 0:
    raise Exception(f"Failed to get video duration: {result.stderr}")

duration = float(result.stdout.strip())
```

- Heavy CPU/GPU work (local Whisper) runs synchronously:
```12:19:app/core/transcribe/local_whisper.py
model = WhisperModel(model_name, device="auto", compute_type="float16")

segments_iter, info = model.transcribe(
    audio_path,
    language=language,
    beam_size=5,
    word_timestamps=True,
)
```

These calls, when executed on the FastAPI server loop/thread, can block the loop and prevent `/health` and the initial trigger response from completing.

### Immediate fix (implemented)

To unblock the server quickly and safely, processing is now offloaded to a dedicated daemon thread. This keeps the FastAPI loop responsive and returns HTTP 200 immediately to Node.

- Current endpoint implementation:
```55:66:app/main.py
@app.post("/process/video")
async def process_video(request: ProcessVideoRequest, background_tasks: BackgroundTasks):
    """Start video processing in a separate daemon thread to keep the event loop responsive"""
    print(f"Received processing request for video: {request.video_id}")

    def _run_processing() -> None:
        # Run the async pipeline in a dedicated event loop on a separate thread
        asyncio.run(video_processor.process_video(request))

    threading.Thread(target=_run_processing, daemon=True).start()

    return {
        "message": "Processing started",
        "video_id": request.video_id
    }
```

Effect:
- Node’s trigger call gets a fast 200 response (no 30s timeout).
- `GET /health` remains responsive while the worker thread downloads/processes.
- Existing pipeline code does not need to change immediately.

### Recommended long-term refactor (true async-friendly pipeline)

Incrementally remove blocking behavior and keep the thread offload until parity is achieved:

1) HTTP calls: migrate `requests` → `httpx.AsyncClient`
- `app/core/utils/download_video.py`: stream with `async for chunk in client.stream(...).aiter_bytes()` and write with `aiofiles`.
- `app/callback.py`, `app/artifacts.py`: replace `requests.post/patch` with `await client.post(...)`.

2) Subprocesses: use asyncio subprocess APIs
- Replace `subprocess.run` and `_run_cmd` with `await asyncio.create_subprocess_exec(...)` and await completion.

3) CPU/GPU-bound tasks
- Wrap heavy work with `await asyncio.to_thread(...)` or move to a `ProcessPoolExecutor` if GIL contention is high.
- For Whisper, consider using a separate worker process or keep the top-level thread offload permanently.

4) File I/O
- Replace large synchronous reads/writes with `aiofiles` where appropriate.

5) Back-pressure & timeouts
- Use explicit timeouts on async operations, and retry policies where needed.

When those steps are complete, the top-level thread offload can be removed if desired, and `background_tasks.add_task` can safely be used again.

### Validation checklist

- Trigger `POST /process/video` returns 200 immediately.
- `GET /health` stays responsive during download, extraction, transcription, and rendering.
- Node logs show progress callbacks arriving (Downloading video, Extracting audio, ...).
- No axios timeouts at 30s for the trigger request.
- Final artifacts upload successfully and status transitions to COMPLETED.

### Trade-offs of the thread-based fix

- **Pros**: Minimal change; restores responsiveness immediately; safe with existing synchronous code.
- **Cons**: Concurrency is bounded by Python threads and underlying libs; CPU-bound workloads still contend; not zero-copy/asynchronous I/O.

### References

- Files involved:
  - `app/main.py` (processing entrypoint)
  - `app/video_processor.py` (pipeline)
  - `app/core/utils/download_video.py` (blocking HTTP download)
  - `app/callback.py`, `app/artifacts.py` (blocking HTTP callbacks/uploads)
  - `app/core/audio/extract.py`, `app/core/utils/video_info.py` (blocking subprocess calls)
  - `app/core/transcribe/local_whisper.py` (CPU/GPU-bound)

### Next steps

- If you want, I can start the incremental async refactor (HTTP → httpx, subprocess → asyncio, CPU-bound → to_thread/process pool) and keep the thread offload until completion.
