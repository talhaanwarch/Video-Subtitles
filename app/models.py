from pydantic import BaseModel
from typing import Optional
from enum import Enum

class ProcessingConfig(BaseModel):
    video_output_format: str = 'soft'

class ProcessVideoRequest(BaseModel):
    video_id: str
    video_url: str
    config: ProcessingConfig



class ArtifactType(str, Enum):
    AUDIO = "AUDIO"
    SUBTITLES_SRT = "SUBTITLES_SRT"
    FINAL_VIDEO = "FINAL_VIDEO"

class CallbackData(BaseModel):
    video_id: str
    step: str
    progress: int
    error_message: Optional[str] = None

