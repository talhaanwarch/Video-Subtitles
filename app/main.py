import asyncio
import os
import threading
from contextlib import asynccontextmanager
from fastapi import FastAPI, BackgroundTasks
from dotenv import load_dotenv

from models import ProcessVideoRequest
from video_processor import VideoProcessor
from callback import CallbackService
from artifacts import ArtifactService

# Load environment variables
load_dotenv()

# Global services
callback_service = CallbackService()
artifact_service = ArtifactService()
video_processor = VideoProcessor(callback_service, artifact_service)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    print("🚀 Python AI Core starting up...")
    print(f"Node API URL: {os.getenv('NODE_API_URL')}")
    
    # Ensure temp directory exists
    temp_dir = os.getenv('TEMP_DIR', '/tmp/subtitle_processing')
    os.makedirs(temp_dir, exist_ok=True)
    
    yield
    
    # Shutdown
    print("🛑 Python AI Core shutting down...")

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

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True if os.getenv('PYTHON_ENV') == 'development' else False
    )