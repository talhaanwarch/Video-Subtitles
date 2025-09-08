import asyncio
import os
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from pathlib import Path
from uuid import uuid4
from fastapi import FastAPI, HTTPException
from dotenv import load_dotenv

from models import TranscribeVideoPathRequest, ProcessingConfig
from core.utils import logger
from core.audio.extract import extract_audio
from core.audio.separator import separate_audio_file
from core.transcribe import generate_subtitles, convert_json_to_srt
from core.llm.enhance import enhance_subtitles_from_json
from core.llm.translate import translate_subtitles_from_json
from core.llm.utils import generate_and_save_summary
from core.renderer import create_final_video
from core.utils.video_info import get_video_duration

import time
# Load environment variables
load_dotenv()

# Thread pool for CPU bound work to keep event loop responsive
processing_executor = ThreadPoolExecutor(max_workers=int(os.getenv('PROCESSING_MAX_WORKERS', '4')))


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("🚀 Local Transcription API starting up…")
    temp_dir = os.getenv('TEMP_DIR', '/tmp/subtitle_processing')
    os.makedirs(temp_dir, exist_ok=True)
    yield
    logger.info("🛑 Local Transcription API shutting down…")
    try:
        processing_executor.shutdown(wait=False, cancel_futures=True)
    except Exception:
        pass


app = FastAPI(
    title="Local Subtitle Transcription API",
    description="Expose /transcribe/path for local file transcription",
    version="1.0.0",
    lifespan=lifespan
)


@app.get("/")
async def root():
    return {"message": "Local Transcription API", "status": "running"}


@app.get("/health")
async def health_check():
    return {"status": "healthy"}


@app.post("/transcribe/path")
async def transcribe_from_path(request: TranscribeVideoPathRequest):
    """Transcribe subtitles directly from a local video file path and return output paths."""
    start_time = time.time()
    video_path = request.video_path
    if not video_path or not os.path.isfile(video_path):
        raise HTTPException(status_code=400, detail="Invalid or non-existent video_path")

    config = request.config or ProcessingConfig()
    temp_dir = os.getenv('TEMP_DIR', '/tmp/subtitle_processing')
    work_dir = Path(temp_dir) / f"local_{uuid4().hex[:8]}"
    work_dir.mkdir(parents=True, exist_ok=True)

    def _run_transcription() -> dict:
        async def _pipeline() -> dict:
            # 0) Log input video duration
            try:
                video_duration_seconds = get_video_duration(str(video_path))
                logger.info(f"Input video duration: {video_duration_seconds} seconds")
            except Exception as e:
                logger.warning(f"Failed to determine input video duration: {e}")

       
            audio_path = await extract_audio(Path(video_path), work_dir)

            # 1.1) Log extracted audio duration
            try:
                audio_duration_seconds = get_video_duration(str(audio_path))
                logger.info(f"Extracted audio duration: {audio_duration_seconds} seconds")
            except Exception as e:
                logger.warning(f"Failed to determine extracted audio duration: {e}")

            # 2) Optional: separate vocals for better ASR if enabled
            audio_for_asr = audio_path
            try:
                if getattr(config.audio.separation, 'enabled', False):
                    vocals_path = separate_audio_file(audio_path, work_dir)
                    if vocals_path:
                        audio_for_asr = Path(vocals_path)
            except Exception:
                # Continue with original audio if separation fails
                pass

            # 3) Transcribe
            json_path, srt_path = await generate_subtitles(audio_for_asr, work_dir, config)

            # 4) Optional LLM processing (summary/enhance/translate)
            processed_srt_path = srt_path
            summary_content = None
            title_content = None

            try:
                if (getattr(config.llm.enhancer, 'enabled', False) or
                    (getattr(config.llm.translator, 'enabled', False) and getattr(config.llm.translator, 'target_language', None))):
                    summary_content, title_content, _ = await generate_and_save_summary(str(json_path), work_dir, config)
            except Exception:
                pass

            if getattr(config.llm.enhancer, 'enabled', False):
                try:
                    enhanced_json_path = await enhance_subtitles_from_json(json_path, work_dir, config, summary_content)
                    processed_srt_path = convert_json_to_srt(enhanced_json_path, work_dir)
                except Exception:
                    pass

            if getattr(config.llm.translator, 'enabled', False) and getattr(config.llm.translator, 'target_language', None):
                try:
                    translated_json_path = await translate_subtitles_from_json(json_path, work_dir, config, summary_content)
                    processed_srt_path = convert_json_to_srt(translated_json_path, work_dir)
                except Exception:
                    pass

            # 5) Optional: create final video (burn/soft) if subtitles are enabled
            final_video_path = None
            try:
                if getattr(config.subtitles, 'enabled', True):
                    mode = getattr(config.subtitles, 'mode', 'burn') or 'burn'
                    final_video_path = await create_final_video(mode, Path(video_path), processed_srt_path, work_dir, config)
            except Exception:
                # Skip rendering errors, still return transcription outputs
                pass

            return {
                "json_path": str(json_path),
                "srt_path": str(srt_path),
                "processed_srt_path": str(processed_srt_path) if processed_srt_path else None,
                "final_video_path": str(final_video_path) if final_video_path else None,
                "work_dir": str(work_dir)
            }

        return asyncio.run(_pipeline())

    loop = asyncio.get_running_loop()
    result = await loop.run_in_executor(processing_executor, _run_transcription)
    end_time = time.time()
    logger.info(f"Transcription completed in {end_time - start_time} seconds.")
    return {
        "message": "Transcription completed",
        "execution_time": end_time - start_time,
        **result
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "local_main:app",
        host="0.0.0.0",
        port=8001,
        reload=True if os.getenv('PYTHON_ENV') == 'development' else False
    )


"""
curl -X POST http://localhost:8001/transcribe/path \
  -H "Content-Type: application/json" \
  -d '{
    "video_path": "/home/talha/Videos/Mehmed Fetihler Sultanı 47.mp4",
    "config": {
      "video": {"input_language": "tr"},
      "audio": {"separation": {"enabled": false}},
      "asr": {"backend": "local_whisper"},
      "subtitles": {"mode": "burn"},
      "llm": {
        "enhancer": {"enabled": false},
        "translator": {"enabled": true, "target_language": "urdu"}
      }
    }
  }'
"""