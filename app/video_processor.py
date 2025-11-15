import os
import aiofiles
from pathlib import Path
import time,json
from models import ProcessVideoRequest, ArtifactType, CallbackData
from core.utils.logger import logger
from callback import CallbackService
from artifacts import ArtifactService

from core.audio.extract import extract_audio
from core.audio.separator import separate_vocals
from core.transcribe import generate_subtitles
from core.transcribe import convert_json_to_srt
from core.renderer import create_final_video
from core.utils.download_video import download_video
from core.utils.download_file import download_file
from core.utils.clean_files import cleanup_files
from core.utils.progress_tracker import ProgressTracker, ProcessingStep
from core.utils.video_info import get_video_duration
from core.llm.enhance import enhance_subtitles_with_llm
from core.llm.translate import translate_subtitles_with_llm
from core.llm.utils import generate_and_save_summary, save_ai_content_to_backend
from core.llm.utils.tracing import get_trace_id
from core.utils.check_audio_source import audio_source_info

class VideoProcessor:
    
    def __init__(self, callback_service: CallbackService, artifact_service: ArtifactService):
        self.callback_service = callback_service
        self.artifact_service = artifact_service
        self.temp_dir = os.getenv('TEMP_DIR', '/tmp/subtitle_processing')
        os.makedirs(self.temp_dir, exist_ok=True)
   
    
    async def process_video(self, request: ProcessVideoRequest) -> None:
        """Main processing pipeline"""
        video_id = request.video_id
        config = request.config
        title = request.title
        description = request.description
        logger.info(f"AIConfig: {config.model_dump_json()}")
        backend_asr = config.asr.backend
        logger.info(f"Title: {title}, Description: {description}")

        is_audio_upload, mime_type, extension = audio_source_info(request.video_url, config)

        # Initialize progress tracker
        progress_tracker = ProgressTracker(config, is_audio_upload)
        
        try:
            # Create working directory
            work_dir = Path(self.temp_dir) / video_id
            work_dir.mkdir(parents=True, exist_ok=True)
            
            logger.info(f"Starting processing for video: {video_id}")
            
            # Step 1: Download input (video or audio)
            #===============================================================
            progress = progress_tracker.get_step_progress(ProcessingStep.DOWNLOAD_VIDEO, 0)
            if is_audio_upload:
                await self.callback_service.update_progress(
                    video_id, "Downloading audio", progress
                )
                start = time.time()
                audio_path = work_dir / f"input_audio{extension}"
                audio_path = await download_file(request.video_url, audio_path)
                end = time.time()
                execution_time = (end - start) / 60.0
                await self.artifact_service.upload_artifact(
                    audio_path, video_id, ArtifactType.AUDIO, execution_time
                )
                video_path = None
            else:
                await self.callback_service.update_progress(
                    video_id, "Downloading video", progress
                )
                video_path = await download_video(request.video_url, work_dir)
                
                # Extract and update video duration
                try:
                    duration = get_video_duration(video_path)
                    await self.callback_service.update_video_duration(video_id, duration)
                    logger.info(f"Updated video duration: {duration} seconds")
                except Exception as e:
                    logger.warning(f"Failed to extract video duration: {e}")
                    # Continue processing even if duration extraction fails
            
            progress = progress_tracker.complete_step(ProcessingStep.DOWNLOAD_VIDEO)
            
            # Step 2: Extract audio (skip if audio was directly uploaded)
            #===============================================================
            if not is_audio_upload:
                progress = progress_tracker.get_step_progress(ProcessingStep.EXTRACT_AUDIO, 0)
                await self.callback_service.update_progress(
                    video_id, "Extracting audio", progress
                )   
                start = time.time()
                audio_path = await extract_audio(video_path, work_dir, backend_asr)
                end = time.time()
                logger.info(f"Audio extraction completed in {end - start} seconds.")
                execution_time = (end - start) / 60.0
                await self.artifact_service.upload_artifact(
                    audio_path, video_id, ArtifactType.AUDIO, execution_time
                )
                progress = progress_tracker.complete_step(ProcessingStep.EXTRACT_AUDIO)

            # Step 3: Separate vocals
            #===============================================================
            audio_for_asr = audio_path  # Default to original audio
            if config.audio.separation.enabled:
                progress = progress_tracker.get_step_progress(ProcessingStep.SEPARATE_VOCALS, 0)
                await self.callback_service.update_progress(
                    video_id, "Separating vocals", progress
                )
                start = time.time()
                vocals_path = separate_vocals(audio_path, work_dir)
                logger.info(f"Vocals path: {vocals_path}")
                if vocals_path:
                    audio_for_asr = vocals_path  # Use separated vocals for ASR
                    end = time.time()
                    execution_time = (end - start) / 60.0
                    await self.artifact_service.upload_artifact(
                        vocals_path, video_id, ArtifactType.VOCALS, execution_time
                    )
                progress = progress_tracker.complete_step(ProcessingStep.SEPARATE_VOCALS)

            # Step 4: Generate subtitles
            #===============================================================
            progress = progress_tracker.get_step_progress(ProcessingStep.GENERATE_SUBTITLES, 0)
            await self.callback_service.update_progress(
                video_id, "Generating subtitles", progress
            )
            start = time.time()
            json_path, srt_path,subtitle_language = await generate_subtitles(audio_for_asr, work_dir,config)
            end = time.time()
            logger.info(f"Subtitles generation completed in {end - start} seconds.")
            if srt_path and json_path:
                execution_time = (end - start) / 60.0
                await self.artifact_service.upload_artifact(
                    srt_path, video_id, ArtifactType.SUBTITLES_SRT, execution_time
                )
                # await self.artifact_service.upload_artifact(
                #     json_path, video_id, ArtifactType.SUBTITLES_JSON, execution_time
                # )
            progress = progress_tracker.complete_step(ProcessingStep.GENERATE_SUBTITLES)
            
            # Generate summary once for consistency across LLM operations (if LLM processing is enabled)
            summary_content = None
            title_content = None
            summary_path = None
            # Generate trace_id for Langfuse tracing
            trace_id = get_trace_id(video_id) if video_id else None
            
            if (config.llm.enhancer.enabled or
                (config.llm.translator.enabled and config.llm.translator.target_language)):
                progress = progress_tracker.get_step_progress(ProcessingStep.GENERATE_SUMMARY, 0)
                await self.callback_service.update_progress(
                    video_id, "Generating transcript summary", progress
                )
                start = time.time()
                summary_content, title_content, summary_path = await generate_and_save_summary(str(json_path), work_dir, config, subtitle_language, title, description, video_id, langfuse_trace_id=trace_id)
                end = time.time()
                logger.info(f"Summary generation completed in {end - start} seconds.")
                if summary_path:
                    execution_time = (end - start) / 60.0
                    await self.artifact_service.upload_artifact(
                        summary_path, video_id, ArtifactType.SUBTITLES_SUMMARY, execution_time
                    )
                    logger.info(f"Uploaded summary artifact: {summary_path}")

                progress = progress_tracker.complete_step(ProcessingStep.GENERATE_SUMMARY)

            processed_srt_path = srt_path  # Default to original SRT
            
            if config.llm.enhancer.enabled:
                progress = progress_tracker.get_step_progress(ProcessingStep.ENHANCE_SUBTITLES, 0)
                await self.callback_service.update_progress(
                    video_id, "Enhancing subtitles", progress
                )
                start = time.time()
                enhanced_json_path = await enhance_subtitles_with_llm(json_path, work_dir, config, summary_content, subtitle_language, title, description, video_id, langfuse_trace_id=trace_id)
                end = time.time()
                logger.info(f"Subtitles enhancement completed in {end - start} seconds.")
                execution_time = (end - start) / 60.0
                
                # Convert enhanced JSON to SRT for final video
                processed_srt_path = convert_json_to_srt(enhanced_json_path, work_dir)
                await self.artifact_service.upload_artifact(
                    processed_srt_path, video_id, ArtifactType.SUBTITLES_SRT_ENHANCED, execution_time
                )
                progress = progress_tracker.complete_step(ProcessingStep.ENHANCE_SUBTITLES)
                
            if config.llm.translator.enabled and config.llm.translator.target_language:
                progress = progress_tracker.get_step_progress(ProcessingStep.TRANSLATE_SUBTITLES, 0)
                await self.callback_service.update_progress(
                    video_id, "Translating subtitles", progress
                )
                start = time.time()
                translated_json_path = await translate_subtitles_with_llm(json_path, work_dir, config, summary_content, subtitle_language, title, description, video_id, langfuse_trace_id=trace_id)
                end = time.time()
                logger.info(f"Subtitles translation completed in {end - start} seconds.")
                execution_time = (end - start) / 60.0
                # Convert translated JSON to SRT for final video (overrides enhanced if both enabled)
                processed_srt_path = convert_json_to_srt(translated_json_path, work_dir)
                await self.artifact_service.upload_artifact(
                    processed_srt_path, video_id, ArtifactType.SUBTITLES_SRT_TRANSLATED, execution_time
                )
                
                progress = progress_tracker.complete_step(ProcessingStep.TRANSLATE_SUBTITLES)
            #============================================================
            # After processing subtitles (enhance/translate), read processed SRT and save AI content to DB
            if summary_content and title_content and processed_srt_path:
                try:
                    async with aiofiles.open(processed_srt_path, 'r', encoding='utf-8') as f:
                        subtitles_text = await f.read()
                    await save_ai_content_to_backend(video_id, summary_content, title_content, subtitles_text)
                except Exception as e:
                    logger.warning(f"Failed to save AI content to backend: {e}")
            
            
            #===============================================================
            # Step 5: Create final video (skip for audio uploads)
            if not is_audio_upload and config.subtitles.enabled:
                logger.info(f"Creating final video for video: {video_id}, subtitles enabled: {config.subtitles.enabled} subtitle only: {config.subtitles.enabled}")
                progress = progress_tracker.get_step_progress(ProcessingStep.CREATE_FINAL_VIDEO, 0)
                await self.callback_service.update_progress(
                    video_id, "Creating final video", progress
                )
                start = time.time()
                final_video_path = await create_final_video(
                    config.subtitles.mode,
                    video_path, processed_srt_path, work_dir, config
                )
                end = time.time()
                logger.info(f"Final video creation completed in {end - start} seconds.")
                execution_time = (end - start) / 60.0
                await self.artifact_service.upload_artifact(
                    final_video_path, video_id, ArtifactType.FINAL_VIDEO, execution_time
                )
                progress = progress_tracker.complete_step(ProcessingStep.CREATE_FINAL_VIDEO)
            
            #===============================================================
            # Step 6: Complete
            await self.callback_service.update_progress(
                video_id, "Processing completed", 100
            )
            
            logger.info(f"Completed processing for video: {video_id}")
            
        except Exception as e:
            error_msg = f"Processing failed: {str(e)}"
            logger.error(f"Error processing video {video_id}: {error_msg}",exc_info=True)
            await self.callback_service.update_error(video_id, error_msg)
        finally:
            # Cleanup
            await cleanup_files(work_dir)  
    
