from pydantic import BaseModel
from typing import Optional
from enum import Enum

class VocalsSeparationConfig(BaseModel):
    """Configuration for vocal separation processing.
    
    This model defines settings for separating vocals from background audio
    in video content, which can improve transcription accuracy.
    
    Attributes:
        enabled (Optional[bool]): Whether vocal separation is enabled.
            Defaults to False.
    """
    enabled: Optional[bool] = False

class AudioConfig(BaseModel):
    """Configuration for audio processing settings.
    
    This model contains all audio-related processing configurations,
    including vocal separation settings.
    
    Attributes:
        separation (Optional[VocalsSeparationConfig]): Vocal separation 
            configuration. Defaults to VocalsSeparationConfig().
    """
    separation: Optional[VocalsSeparationConfig] = VocalsSeparationConfig()

class VideoConfig(BaseModel):
    """Configuration for video processing settings.
    
    This model defines video-specific processing parameters such as
    the input language for transcription.
    
    Attributes:
        input_language (Optional[str]): The language of the input video.
            Used for transcription accuracy. Defaults to 'en' (English).
    """
    input_language: Optional[str] = 'en'

class ASRBackend(str, Enum):
    """Enumeration of available Automatic Speech Recognition (ASR) backends.
    
    This enum defines the supported ASR services for transcription:
    - LOCAL_WHISPER: Local Whisper model processing
    - GROQ_WHISPER: Groq's Whisper API service
    - ASSEMBLYAI: AssemblyAI transcription service
    """
    LOCAL_WHISPER = 'local_whisper'
    GROQ_WHISPER = 'groq_whisper'
    ASSEMBLYAI = 'assemblyai'

class ASRConfig(BaseModel):
    """Configuration for Automatic Speech Recognition (ASR) processing.
    
    This model defines settings for speech-to-text transcription,
    including the backend service and model specifications.
    
    Attributes:
        backend (Optional[ASRBackend]): The ASR backend to use.
            Defaults to ASRBackend.LOCAL_WHISPER.
        whisper_model (Optional[str]): Whisper model name for local processing.
            Defaults to 'large-v3'.
        groq_model (Optional[str]): Groq Whisper model name.
            Defaults to 'whisper-large-v3'.
    """
    backend: Optional[ASRBackend] = ASRBackend.LOCAL_WHISPER
    whisper_model: Optional[str] = 'large-v3'
    groq_model: Optional[str] = 'whisper-large-v3'

class EnhancerConfig(BaseModel):
    """Configuration for subtitle enhancement processing.
    
    This model defines settings for improving subtitle quality using
    Large Language Models (LLMs) to correct grammar, punctuation,
    and formatting.
    
    Attributes:
        enabled (Optional[bool]): Whether subtitle enhancement is enabled.
            Defaults to False.
    """
    enabled: Optional[bool] = False

class TranslatorConfig(BaseModel):
    """Configuration for subtitle translation processing.
    
    This model defines settings for translating subtitles from the source
    language to a target language using LLMs.
    
    Attributes:
        enabled (Optional[bool]): Whether subtitle translation is enabled.
            Defaults to False.
        target_language (Optional[str]): Target language for translation.
            Defaults to 'urdu'.
        font_name (Optional[str]): Font name for rendered subtitles.
            If None, auto-selects based on target_language. Defaults to None.
    """
    enabled: Optional[bool] = False
    target_language: Optional[str] = 'urdu'
    font_name: Optional[str] = None  # If None, auto-select based on target_language
 
class LLMConfig(BaseModel):
    """Configuration for Large Language Model (LLM) processing.
    
    This model defines settings for LLM-based operations such as
    subtitle enhancement and translation.
    
    Attributes:
        backend (Optional[str]): The LLM backend service to use.
            Defaults to 'openrouter'.
        model (Optional[str]): The specific LLM model identifier.
            Defaults to 'google/gemini-2.0-flash-001'.
        enhancer (Optional[EnhancerConfig]): Subtitle enhancement configuration.
            Defaults to EnhancerConfig().
        translator (Optional[TranslatorConfig]): Translation configuration.
            Defaults to TranslatorConfig().
    """
    backend: Optional[str] = 'openrouter'
    model: Optional[str] = 'google/gemini-2.0-flash-001'
    enhancer: Optional[EnhancerConfig] = EnhancerConfig()
    translator: Optional[TranslatorConfig] = TranslatorConfig()

class SubtitlesConfig(BaseModel):
    """Configuration for subtitle rendering and appearance.
    
    This model defines settings for how subtitles are rendered
    and displayed in the final video output.
    
    Attributes:
        enabled (Optional[bool]): Whether subtitle rendering is enabled.
            Defaults to True.
        mode (Optional[str]): Subtitle rendering mode ('burn' or 'soft').
            'burn' embeds subtitles directly into video frames.
            Defaults to 'burn'.
        box_opacity (Optional[float]): Opacity of subtitle background box.
            Range 0.0 (transparent) to 1.0 (opaque). Defaults to 0.8.
        font_name (Optional[str]): Font family name for subtitle text.
            If None, uses system default. Defaults to None.
        font_size (Optional[int]): Font size for subtitle text in points.
            Defaults to 30.
    """
    enabled: Optional[bool] = True
    mode: Optional[str] = 'burn'
    box_opacity: Optional[float] = 0.8
    font_name: Optional[str] = None
    font_size: Optional[int] = 30

class APIConfig(BaseModel):
    """Configuration for external API credentials.
    
    This model stores API keys and credentials for various external
    services used in video processing, transcription, and LLM operations.
    
    Attributes:
        groq_api_key (Optional[str]): API key for Groq services.
            Defaults to empty string.
        openai_api_key (Optional[str]): API key for OpenAI services.
            Defaults to empty string.
        openrouter_api_key (Optional[str]): API key for OpenRouter services.
            Defaults to empty string.
        assemblyai_api_key (Optional[str]): API key for AssemblyAI services.
            Defaults to empty string.
    """
    groq_api_key: Optional[str] = ''
    openai_api_key: Optional[str] = ''
    openrouter_api_key: Optional[str] = ''
    assemblyai_api_key: Optional[str] = ''

class ProcessingConfig(BaseModel):
    """Master configuration for video processing pipeline.
    
    This model aggregates all configuration settings for the complete
    video processing workflow, from input to final output with subtitles.
    
    Attributes:
        video (Optional[VideoConfig]): Video processing settings.
            Defaults to VideoConfig().
        audio (Optional[AudioConfig]): Audio processing settings.
            Defaults to AudioConfig().
        asr (Optional[ASRConfig]): Automatic Speech Recognition settings.
            Defaults to ASRConfig().
        llm (Optional[LLMConfig]): Large Language Model settings.
            Defaults to LLMConfig().
        subtitles (Optional[SubtitlesConfig]): Subtitle rendering settings.
            Defaults to SubtitlesConfig().
        api (Optional[APIConfig]): API credentials and keys.
            Defaults to APIConfig().
    """
    video: Optional[VideoConfig] = VideoConfig()
    audio: Optional[AudioConfig] = AudioConfig()
    asr: Optional[ASRConfig] = ASRConfig()
    llm: Optional[LLMConfig] = LLMConfig()
    subtitles: Optional[SubtitlesConfig] = SubtitlesConfig()
    api: Optional[APIConfig] = APIConfig()

class ProcessVideoRequest(BaseModel):
    """Request model for video processing operations.
    
    This model defines the structure for requests to process videos
    with subtitle generation, enhancement, and translation.
    
    Attributes:
        video_id (str): Unique identifier for the video processing task.
        video_url (str): URL or path to the input video file.
        config (ProcessingConfig): Complete processing configuration settings.
    
    Example:
        >>> request = ProcessVideoRequest(
        ...     video_id="video123",
        ...     video_url="https://example.com/video.mp4",
        ...     config=ProcessingConfig()
        ... )
    """
    video_id: str
    video_url: str
    config: ProcessingConfig



class ArtifactType(str, Enum):
    """Enumeration of artifact types generated during video processing.
    
    This enum defines all possible output artifacts that can be generated
    during the video processing pipeline, from audio extraction to final
    rendered video with subtitles.
    
    Values:
        AUDIO: Extracted audio file from input video
        VOCALS: Separated vocal audio (when vocal separation is enabled)
        SUBTITLES_SRT: Original transcription in SRT format
        SUBTITLES_JSON: Original transcription in JSON format
        SUBTITLES_SRT_ENHANCED: LLM-enhanced subtitles in SRT format
        SUBTITLES_JSON_ENHANCED: LLM-enhanced subtitles in JSON format
        SUBTITLES_SRT_TRANSLATED: Translated subtitles in SRT format
        SUBTITLES_JSON_TRANSLATED: Translated subtitles in JSON format
        FINAL_VIDEO: Final video with embedded or soft subtitles
        SUBTITLES_SUMMARY: Generated summary of video content
    """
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
    """Model for progress callback data during video processing.
    
    This model defines the structure of progress updates sent during
    video processing operations to track status and handle errors.
    
    Attributes:
        video_id (str): Unique identifier of the video being processed.
        step (str): Current processing step or operation name.
        progress (int): Progress percentage (0-100) of current step.
        error_message (Optional[str]): Error message if processing failed.
            None if no error occurred. Defaults to None.
    
    Example:
        >>> callback = CallbackData(
        ...     video_id="video123",
        ...     step="transcription",
        ...     progress=75,
        ...     error_message=None
        ... )
    """
    video_id: str
    step: str
    progress: int
    error_message: Optional[str] = None

