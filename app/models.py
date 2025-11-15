from pydantic import BaseModel
from typing import Optional
from enum import Enum

class VocalsSeparationConfig(BaseModel):
    enabled: Optional[bool] = False

class AudioConfig(BaseModel):
    separation: Optional[VocalsSeparationConfig] = VocalsSeparationConfig()

class VideoConfig(BaseModel):
    input_language: Optional[str] = 'en'

class ASRBackend(str, Enum):
    LOCAL_WHISPER = 'local_whisper'
    GROQ_WHISPER = 'groq_whisper'
    ASSEMBLYAI = 'assemblyai'
    CLOUD_WHISPER = 'cloud_whisper'

class ASRConfig(BaseModel):
    backend: Optional[ASRBackend] = ASRBackend.LOCAL_WHISPER
    whisper_model: Optional[str] = 'turbo'
    groq_model: Optional[str] = 'whisper-large-v3-turbo'

class EnhancerConfig(BaseModel):
    enabled: Optional[bool] = False

class TranslatorConfig(BaseModel):
    enabled: Optional[bool] = False
    target_language: Optional[str] = 'urdu'
    font_name: Optional[str] = None  # If None, auto-select based on target_language
 
class LLMConfig(BaseModel):
    backend: Optional[str] = 'openrouter'
    model: Optional[str] = 'google/gemini-2.5-flash'
    enhancer: Optional[EnhancerConfig] = EnhancerConfig()
    translator: Optional[TranslatorConfig] = TranslatorConfig()
    context: Optional[str] = None  # User-provided context for summarization only (not used in enhancement/translation)

class SubtitlesConfig(BaseModel):
    enabled: Optional[bool] = True
    mode: Optional[str] = 'burn'
    box_opacity: Optional[float] = 0.8
    font_name: Optional[str] = None
    font_size: Optional[int] = 30

class APIConfig(BaseModel):
    groq_api_key: Optional[str] = ''
    openai_api_key: Optional[str] = ''
    openrouter_api_key: Optional[str] = ''
    assemblyai_api_key: Optional[str] = ''

class ProcessingConfig(BaseModel):
    video: Optional[VideoConfig] = VideoConfig()
    audio: Optional[AudioConfig] = AudioConfig()
    asr: Optional[ASRConfig] = ASRConfig()
    llm: Optional[LLMConfig] = LLMConfig()
    subtitles: Optional[SubtitlesConfig] = SubtitlesConfig()
    api: Optional[APIConfig] = APIConfig()
    # Media metadata passed from backend
    media: Optional[dict] = None

class ProcessVideoRequest(BaseModel):
    video_id: str
    video_url: str
    config: ProcessingConfig
    title: Optional[str] = None
    description: Optional[str] = None



class TranscribeVideoPathRequest(BaseModel):
    video_path: str
    config: Optional[ProcessingConfig] = None


class ArtifactType(str, Enum):
    AUDIO = "AUDIO"
    VOCALS = "VOCALS"
    
    SUBTITLES_SRT = "SUBTITLES_SRT"
    SUBTITLES_JSON = "SUBTITLES_JSON"

    SUBTITLES_SRT_ENHANCED = "SUBTITLES_SRT_ENHANCED"
    SUBTITLES_JSON_ENHANCED = "SUBTITLES_JSON_ENHANCED"
    SUBTITLES_SRT_TRANSLATED = "SUBTITLES_SRT_TRANSLATED"
    SUBTITLES_JSON_TRANSLATED = "SUBTITLES_JSON_TRANSLATED"

    FINAL_VIDEO = "FINAL_VIDEO"
    SUBTITLES_SUMMARY = "SUBTITLES_SUMMARY"

class CallbackData(BaseModel):
    video_id: str
    step: str
    progress: int
    error_message: Optional[str] = None

