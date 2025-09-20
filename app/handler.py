import runpod
import asyncio
import os
import traceback
from pathlib import Path
from dotenv import load_dotenv

from models import ProcessVideoRequest, ProcessingConfig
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

def handler(job):
    """
    RunPod handler for video subtitle processing.
    
    Expected input format:
    {
        "video_id": "unique_video_id",
        "video_url": "https://example.com/video.mp4",
        "config": {
            "video": {"input_language": "en"},
            "audio": {"separation": {"enabled": false}},
            "asr": {
                "backend": "local_whisper",
                "whisper_model": "large-v3",
                "groq_model": "whisper-large-v3-turbo"
            },
            "llm": {
                "backend": "openrouter",
                "model": "google/gemini-2.0-flash-001",
                "enhancer": {"enabled": false},
                "translator": {"enabled": false, "target_language": "urdu", "font_name": null},
                "context": null
            },
            "subtitles": {
                "enabled": true,
                "mode": "burn",
                "box_opacity": 0.8,
                "font_name": null,
                "font_size": 30
            },
            "api": {
                "groq_api_key": "",
                "openai_api_key": "",
                "openrouter_api_key": "",
                "assemblyai_api_key": ""
            }
        }
    }
    """
    
    try:
        job_input = job["input"]
        logger.info(f"Received RunPod job: {job_input.get('video_id', 'unknown')}")
        
        # Validate required fields
        if not job_input.get("video_id"):
            return {"error": "Missing required field: video_id"}
        
        if not job_input.get("video_url"):
            return {"error": "Missing required field: video_url"}
        
        # Create ProcessVideoRequest from input
        try:
            # If config is not provided, use defaults
            config_data = job_input.get("config", {})
            config = ProcessingConfig(**config_data)
            
            request = ProcessVideoRequest(
                video_id=job_input["video_id"],
                video_url=job_input["video_url"],
                config=config
            )
        except Exception as e:
            return {"error": f"Invalid input format: {str(e)}"}
        
        # Ensure temp directory exists
        temp_dir = os.getenv('TEMP_DIR', '/tmp/subtitle_processing')
        os.makedirs(temp_dir, exist_ok=True)
        
        # Run the async processing pipeline
        try:
            # Get or create event loop
            try:
                loop = asyncio.get_event_loop()
                if loop.is_running():
                    # If loop is already running, create a new task
                    import concurrent.futures
                    with concurrent.futures.ThreadPoolExecutor() as executor:
                        future = executor.submit(asyncio.run, process_video_sync(request))
                        result = future.result()
                else:
                    result = asyncio.run(process_video_sync(request))
            except RuntimeError:
                # No event loop exists, create one
                result = asyncio.run(process_video_sync(request))
            
            return result
        except Exception as e:
            error_msg = f"Processing failed: {str(e)}"
            logger.error(f"Error processing video {request.video_id}: {error_msg}")
            logger.error(traceback.format_exc())
            return {"error": error_msg}
            
    except Exception as e:
        error_msg = f"Handler failed: {str(e)}"
        logger.error(error_msg)
        logger.error(traceback.format_exc())
        return {"error": error_msg}

async def process_video_sync(request: ProcessVideoRequest):
    """
    Synchronous wrapper for the async video processing pipeline
    """
    try:
        # Process the video
        await video_processor.process_video(request)
        
        # Return success response with artifacts information
        work_dir = Path(video_processor.temp_dir) / request.video_id
        
        # Check what artifacts were created
        artifacts = []
        if work_dir.exists():
            for file_path in work_dir.iterdir():
                if file_path.is_file():
                    artifacts.append({
                        "filename": file_path.name,
                        "size": file_path.stat().st_size,
                        "path": str(file_path)
                    })
        
        return {
            "status": "success",
            "message": f"Video processing completed for {request.video_id}",
            "video_id": request.video_id,
            "artifacts_created": len(artifacts),
            "artifacts": artifacts[:10]  # Limit to first 10 artifacts in response
        }
        
    except Exception as e:
        error_msg = f"Processing pipeline failed: {str(e)}"
        logger.error(error_msg)
        logger.error(traceback.format_exc())
        raise e

# Start the serverless function
if __name__ == "__main__":
    logger.info("🚀 Starting RunPod Video Subtitle Processing Handler")
    runpod.serverless.start({"handler": handler})
