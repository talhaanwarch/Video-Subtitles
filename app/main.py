import asyncio
import os
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from fastapi import FastAPI, BackgroundTasks
from dotenv import load_dotenv

from models import ProcessVideoRequest
from core.utils import logger
from video_processor import VideoProcessor
from callback import CallbackService
from artifacts import ArtifactService

# Load environment variables
load_dotenv()

# Global services
callback_service = CallbackService()
artifact_service = ArtifactService()
video_processor = VideoProcessor(callback_service, artifact_service)
processing_executor = ThreadPoolExecutor(max_workers=int(os.getenv('PROCESSING_MAX_WORKERS', '4')))

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("🚀 Python AI Core starting up…")
    logger.info(f"Node API URL: {os.getenv('NODE_API_URL')}")
    
    # Ensure temp directory exists
    temp_dir = os.getenv('TEMP_DIR', '/tmp/subtitle_processing')
    os.makedirs(temp_dir, exist_ok=True)
    
    yield
    
    # Shutdown
    logger.info("🛑 Python AI Core shutting down…")
    # Attempt to gracefully shut down the thread pool executor for processing tasks.
    # This ensures that no new tasks are accepted and attempts to cancel running futures,
    # but does not wait for currently running tasks to finish.
    try:
        processing_executor.shutdown(wait=False, cancel_futures=True)
    except Exception:
        # Ignore any exceptions during shutdown (e.g., if already shut down)
        pass

app = FastAPI(
    title="Subtitle Generation AI Core",
    description="AI processing core for subtitle generation system",
    version="1.0.0",
    lifespan=lifespan
)

@app.get("/")
async def root():
    return {"message": "Subtitle Generation AI Core", "status": "running"}

@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "message": "AI core is running",
        "node_api_url": os.getenv('NODE_API_URL')
    }

@app.post("/process/video")
async def process_video(request: ProcessVideoRequest, background_tasks: BackgroundTasks):
    """Start video processing in a bounded worker thread to keep the event loop responsive"""
    logger.info(f"Received processing request for video: {request.video_id}")

    def _run_processing() -> None:
        # Run the async pipeline in a dedicated event loop on a worker thread
        asyncio.run(video_processor.process_video(request))

    processing_executor.submit(_run_processing)

    return {
        "message": "Processing started",
        "video_id": request.video_id
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True if os.getenv('PYTHON_ENV') == 'development' else False
    )