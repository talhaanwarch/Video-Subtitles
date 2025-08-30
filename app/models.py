from pydantic import BaseModel
from typing import Optional, Dict, Any, List
from enum import Enum

class ProcessingConfig(BaseModel):
    subtitle_format: str = 'both'
    video_output: str = 'soft'

class ProcessVideoRequest(BaseModel):
    video_id: str
    video_url: str
    config: ProcessingConfig
    callback_url: str

class ProcessingStep(BaseModel):
    name: str
    progress: int
    description: str

class ArtifactType(str, Enum):
    AUDIO = "AUDIO"
    SUBTITLES_SRT = "SUBTITLES_SRT"
    FINAL_VIDEO = "FINAL_VIDEO"

class CallbackData(BaseModel):
    video_id: str
    step: str
    progress: int
    error_message: Optional[str] = None

class ArtifactUploadData(BaseModel):
    video_id: str
    artifact_type: str
    file_path: str