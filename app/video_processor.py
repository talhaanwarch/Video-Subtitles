import os
import traceback
from pathlib import Path

from models import ProcessVideoRequest, ArtifactType, CallbackData
from callback import CallbackService
from artifacts import ArtifactService

from core.audio.extract import extract_audio
from core.audio.separator import separate_audio_file
from core.transcribe import generate_subtitles
from core.transcribe import convert_json_to_srt
from core.renderer import create_final_video
from core.utils.download_video import download_video
from core.utils.clean_files import cleanup_files
from core.utils.progress_tracker import ProgressTracker, ProcessingStep
from core.utils.video_info import get_video_duration
from core.llm.enhance import enhance_subtitles_from_json
from core.llm.translate import translate_subtitles_from_json
from core.llm.utils import generate_and_save_summary

class VideoProcessor:
    """Main video processing pipeline for subtitle generation.
    
    Orchestrates the complete video processing workflow including video download,
    audio extraction, speech recognition, subtitle enhancement/translation, and
    final video generation with embedded or soft subtitles.
    
    Attributes:
        callback_service: Service for sending progress updates
        artifact_service: Service for uploading generated artifacts
        temp_dir: Temporary directory for processing files
    """
    
    def __init__(self, callback_service: CallbackService, artifact_service: ArtifactService):
        """Initialize the VideoProcessor with required services.
        
        Args:
            callback_service: Service instance for progress callbacks and notifications.
            artifact_service: Service instance for artifact storage and management.
            
        Example:
            >>> callback_svc = CallbackService()
            >>> artifact_svc = ArtifactService()
            >>> processor = VideoProcessor(callback_svc, artifact_svc)
        """
        self.callback_service = callback_service
        self.artifact_service = artifact_service
        self.temp_dir = os.getenv('TEMP_DIR', '/tmp/subtitle_processing')
        os.makedirs(self.temp_dir, exist_ok=True)

        # utils functions
        self._download_video = download_video
        self._extract_audio = extract_audio
        self._separate_vocals = separate_audio_file
        self._generate_subtitles = generate_subtitles
        self._enhance_subtitles = enhance_subtitles_from_json
        self._translate_subtitles = translate_subtitles_from_json
        self._create_final_video = create_final_video
        self._cleanup_files = cleanup_files
       
    
    async def process_video(self, request: ProcessVideoRequest) -> None:
        """Execute the complete video processing pipeline.
        
        Processes a video through all configured stages including download, audio extraction,
        vocal separation (if enabled), transcription, LLM enhancement/translation (if enabled),
        and final video generation with subtitles.
        
        Args:
            request: Video processing request containing video details and configuration.
            
        Raises:
            Exception: Any processing errors are caught, logged, and reported via callback.
            
        Example:
            >>> request = ProcessVideoRequest(
            ...     video_id="video_123",
            ...     video_url="https://example.com/video.mp4",
            ...     config=ProcessingConfig()
            ... )
            >>> await processor.process_video(request)
        """
        video_id = request.video_id
        config = request.config
        print(f"AIConfig: {config}")
        print("Subtitles Config: ", config.subtitles.mode)
        
        # Initialize progress tracker
        progress_tracker = ProgressTracker(config)
        
        try:
            # Create working directory
            work_dir = Path(self.temp_dir) / video_id
            work_dir.mkdir(parents=True, exist_ok=True)
            
            print(f"Starting processing for video: {video_id}")
            
            # Step 1: Download video
            #===============================================================
            progress = progress_tracker.get_step_progress(ProcessingStep.DOWNLOAD_VIDEO, 0)
            await self.callback_service.update_progress(
                video_id, "Downloading video", progress
            )
            
            video_path = await self._download_video(request.video_url, work_dir)
            
            # Extract and update video duration
            try:
                duration = get_video_duration(video_path)
                await self.callback_service.update_video_duration(video_id, duration)
                print(f"Updated video duration: {duration} seconds")
            except Exception as e:
                print(f"Failed to extract video duration: {e}")
                # Continue processing even if duration extraction fails
            
            progress = progress_tracker.complete_step(ProcessingStep.DOWNLOAD_VIDEO)
            
            # Step 2: Extract audio
            #===============================================================
            progress = progress_tracker.get_step_progress(ProcessingStep.EXTRACT_AUDIO, 0)
            await self.callback_service.update_progress(
                video_id, "Extracting audio", progress
            )
            
            audio_path = await self._extract_audio(video_path, work_dir)
            progress = progress_tracker.complete_step(ProcessingStep.EXTRACT_AUDIO)
            
            await self.artifact_service.upload_artifact(
                audio_path, video_id, ArtifactType.AUDIO
            )

            # Step 3: Separate vocals
            #===============================================================
            if config.audio.separation.enabled:
                progress = progress_tracker.get_step_progress(ProcessingStep.SEPARATE_VOCALS, 0)
                await self.callback_service.update_progress(
                    video_id, "Separating vocals", progress
                )
                vocals_path = self._separate_vocals(audio_path, work_dir)
                print(f"Vocals path: {vocals_path}")

                if vocals_path:
                    await self.artifact_service.upload_artifact(
                        vocals_path, video_id, ArtifactType.VOCALS 
                    )
                progress = progress_tracker.complete_step(ProcessingStep.SEPARATE_VOCALS)
            else:
                vocals_path = audio_path

            # Step 4: Generate subtitles
            #===============================================================
            progress = progress_tracker.get_step_progress(ProcessingStep.GENERATE_SUBTITLES, 0)
            await self.callback_service.update_progress(
                video_id, "Generating subtitles", progress
            )
            
            json_path, srt_path = await self._generate_subtitles(audio_path, work_dir,config)
            
            if srt_path and json_path:
                await self.artifact_service.upload_artifact(
                    srt_path, video_id, ArtifactType.SUBTITLES_SRT
                )
                await self.artifact_service.upload_artifact(
                    json_path, video_id, ArtifactType.SUBTITLES_JSON
                )
            progress = progress_tracker.complete_step(ProcessingStep.GENERATE_SUBTITLES)
            
            # Generate summary once for consistency across LLM operations (if LLM processing is enabled)
            summary_content = None
            summary_path = None
            if (config.llm.enhancer.enabled or
                (config.llm.translator.enabled and config.llm.translator.target_language)):
                progress = progress_tracker.get_step_progress(ProcessingStep.GENERATE_SUMMARY, 0)
                await self.callback_service.update_progress(
                    video_id, "Generating transcript summary", progress
                )

                summary_content, summary_path = await generate_and_save_summary(str(json_path), work_dir, config)

                if summary_path:
                    await self.artifact_service.upload_artifact(
                        summary_path, video_id, ArtifactType.SUBTITLES_SUMMARY
                    )
                    print(f"Uploaded summary artifact: {summary_path}")

                progress = progress_tracker.complete_step(ProcessingStep.GENERATE_SUMMARY)
            
            processed_srt_path = srt_path  # Default to original SRT
            
            if config.llm.enhancer.enabled:
                progress = progress_tracker.get_step_progress(ProcessingStep.ENHANCE_SUBTITLES, 0)
                await self.callback_service.update_progress(
                    video_id, "Enhancing subtitles", progress
                )

                enhanced_json_path = await self._enhance_subtitles(json_path, work_dir, config, summary_content)
                await self.artifact_service.upload_artifact(
                    enhanced_json_path, video_id, ArtifactType.SUBTITLES_JSON_ENHANCED
                )
                # Convert enhanced JSON to SRT for final video
                processed_srt_path = convert_json_to_srt(enhanced_json_path, work_dir)
                progress = progress_tracker.complete_step(ProcessingStep.ENHANCE_SUBTITLES)
                
            if config.llm.translator.enabled and config.llm.translator.target_language:
                progress = progress_tracker.get_step_progress(ProcessingStep.TRANSLATE_SUBTITLES, 0)
                await self.callback_service.update_progress(
                    video_id, "Translating subtitles", progress
                )

                translated_json_path = await self._translate_subtitles(json_path, work_dir, config, summary_content)
                await self.artifact_service.upload_artifact(
                    translated_json_path, video_id, ArtifactType.SUBTITLES_JSON_TRANSLATED
                )
                # Convert translated JSON to SRT for final video (overrides enhanced if both enabled)
                processed_srt_path = convert_json_to_srt(translated_json_path, work_dir)
                progress = progress_tracker.complete_step(ProcessingStep.TRANSLATE_SUBTITLES)
             
            #===============================================================
            # Step 5: Create final video
            progress = progress_tracker.get_step_progress(ProcessingStep.CREATE_FINAL_VIDEO, 0)
            await self.callback_service.update_progress(
                video_id, "Creating final video", progress
            )
            
            final_video_path = await self._create_final_video(
                config.subtitles.mode,
                video_path, processed_srt_path, work_dir, config
            )
            
            await self.artifact_service.upload_artifact(
                final_video_path, video_id, ArtifactType.FINAL_VIDEO
            )
            progress = progress_tracker.complete_step(ProcessingStep.CREATE_FINAL_VIDEO)
            
            #===============================================================
            # Step 6: Complete
            await self.callback_service.update_progress(
                video_id, "Processing completed", 100
            )
            
            print(f"Completed processing for video: {video_id}")
            
        except Exception as e:
            error_msg = f"Processing failed: {str(e)}"
            print(f"Error processing video {video_id}: {error_msg}")
            print(traceback.format_exc())
            await self.callback_service.update_error(video_id, error_msg)
            
        finally:
            # Cleanup
            await self._cleanup_files(work_dir)  
    
