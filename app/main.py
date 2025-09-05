import asyncio
import os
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
    """Manage FastAPI application lifespan events.
    
    Handles startup and shutdown operations for the subtitle generation API.
    Creates necessary directories and manages resource cleanup.
    
    Args:
        app: The FastAPI application instance.
        
    Yields:
        None: Control back to FastAPI after startup operations.
        
    Example:
        Used internally by FastAPI during application lifecycle.
    """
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
    """Root endpoint for the subtitle generation API.
    
    Returns basic information about the API service status.
    
    Returns:
        dict: A dictionary containing service message and status.
        
    Example:
        >>> response = await client.get("/")
        >>> print(response.json())
        {'message': 'Subtitle Generation AI Core', 'status': 'running'}
    """
    return {"message": "Subtitle Generation AI Core", "status": "running"}

@app.get("/health")
async def health_check():
    """Health check endpoint for monitoring service availability.
    
    Provides health status information including the configured Node API URL.
    Used by monitoring systems and load balancers to verify service health.
    
    Returns:
        dict: Health status information containing:
            - status: Always "healthy" if service is responding
            - message: Human-readable status message
            - node_api_url: Configured Node.js API URL from environment
            
    Example:
        >>> response = await client.get("/health")
        >>> print(response.json())
        {
            'status': 'healthy',
            'message': 'AI core is running', 
            'node_api_url': 'http://localhost:3000'
        }
    """
    return {
        "status": "healthy",
        "message": "AI core is running",
        "node_api_url": os.getenv('NODE_API_URL')
    }

@app.post("/process/video")
async def process_video(request: ProcessVideoRequest, background_tasks: BackgroundTasks):
    """Initiate video processing in background.
    
    Accepts a video processing request and starts the subtitle generation pipeline
    as a background task. The processing includes video download, audio extraction,
    transcription, enhancement, translation (if configured), and final video generation.
    
    Args:
        request: Video processing request containing video ID, URL, and configuration.
        background_tasks: FastAPI BackgroundTasks instance for async processing.
        
    Returns:
        dict: Response containing:
            - message: Confirmation that processing has started
            - video_id: The unique identifier for the video being processed
            
    Example:
        >>> request = ProcessVideoRequest(
        ...     video_id="abc123",
        ...     video_url="https://example.com/video.mp4",
        ...     config=ProcessingConfig()
        ... )
        >>> response = await process_video(request, background_tasks)
        >>> print(response)
        {'message': 'Processing started', 'video_id': 'abc123'}
    """
    print(f"Received processing request for video: {request.video_id}")
    
    # Add processing task to background
    background_tasks.add_task(video_processor.process_video, request)
    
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