import asyncio
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from dotenv import load_dotenv

from models import ProcessVideoRequest

# Load environment variables
load_dotenv()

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
async def process_video(request: ProcessVideoRequest):
    """Deprecated endpoint - processing now handled by Redis worker"""
    print(f"⚠️  Deprecated endpoint called for video: {request.video_id}")
    
    return {
        "message": "This endpoint is deprecated. Processing is now handled by Redis worker.",
        "video_id": request.video_id,
        "status": "deprecated"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True if os.getenv('PYTHON_ENV') == 'development' else False
    )