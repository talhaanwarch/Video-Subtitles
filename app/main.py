import asyncio
import os
import httpx
from contextlib import asynccontextmanager
from fastapi import FastAPI, BackgroundTasks, HTTPException, Header, Depends
from fastapi import FastAPI, BackgroundTasks, HTTPException, Header, Depends
from dotenv import load_dotenv

from models import ProcessVideoRequest
from core.utils.logger import logger
from video_processor import VideoProcessor
from callback import CallbackService
from artifacts import ArtifactService

# Import Sentry for error reporting (only initializes in production)
try:
    import sentry_sdk
    SENTRY_AVAILABLE = True
except ImportError:
    SENTRY_AVAILABLE = False

# Load environment variables
load_dotenv()

# Internal API Key validation dependency
async def validate_internal_api_key(x_internal_api_key: str = Header(..., alias="X-Internal-API-Key")):
    """Validate internal API key for Node.js to Python communication"""
    expected_key = os.getenv('INTERNAL_API_KEY')
    if not expected_key:
        raise HTTPException(
            status_code=500,
            detail="Internal API key not configured on Python service"
        )

    if x_internal_api_key != expected_key:
        raise HTTPException(
            status_code=403,
            detail="Invalid internal API key"
        )

    return x_internal_api_key

# Global services
callback_service = CallbackService()
artifact_service = ArtifactService()
video_processor = VideoProcessor(callback_service, artifact_service)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("🚀 Python AI Core starting up…")
    logger.info(f"Node API URL: {os.getenv('NODE_API_URL')}")

    # Ensure temp directory exists
    temp_dir = os.getenv('TEMP_DIR', '/tmp/subtitle_processing')
    os.makedirs(temp_dir, exist_ok=True)

    # Configure connection pools and limits for production stability
    # Reduced max_connections from 100 to 50 to prevent resource exhaustion
    limits = httpx.Limits(max_keepalive_connections=20, max_connections=50)
    timeout = httpx.Timeout(30.0, connect=10.0)

    # Set default HTTP client for the app (can be used by services)
    app.state.http_client = httpx.AsyncClient(limits=limits, timeout=timeout)

    yield

    # Shutdown
    logger.info("🛑 Python AI Core shutting down…")
    # Cleanup HTTP client
    await app.state.http_client.aclose()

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
async def process_video(
    request: ProcessVideoRequest,
    background_tasks: BackgroundTasks,
    _: str = Depends(validate_internal_api_key)
):
    """Start video processing using FastAPI background tasks for proper async execution"""
    logger.info(f"Received processing request for video: {request.video_id}")

    # Create a wrapper function to handle exceptions from background tasks
    async def process_with_error_handling():
        try:
            await video_processor.process_video(request)
        except Exception as e:
            logger.error(f"Background task failed for video {request.video_id}: {e}")
            logger.exception(e)
            
            # Report error to Sentry if available and in production
            if SENTRY_AVAILABLE and os.getenv('PYTHON_ENV') == 'production':
                try:
                    sentry_sdk.capture_exception(e)
                    logger.info(f"Error reported to Sentry for video {request.video_id}")
                except Exception as sentry_error:
                    logger.error(f"Failed to report error to Sentry: {sentry_error}")

    # Run async pipeline directly in main event loop using background tasks
    background_tasks.add_task(process_with_error_handling)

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