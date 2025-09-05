import os
import traceback
import time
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
    
    def __init__(self, callback_service: CallbackService, artifact_service: ArtifactService):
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
        """Main processing pipeline"""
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
            
            # INSTRUMENTATION: Time the audio upload to prove blocking behavior
            upload_start_time = time.time()
            print(f"[TIMING] Starting audio upload at {upload_start_time:.2f}")
            
            await self.artifact_service.upload_artifact(
                audio_path, video_id, ArtifactType.AUDIO
            )
            
            upload_end_time = time.time()
            upload_duration = upload_end_time - upload_start_time
            print(f"[TIMING] Audio upload completed at {upload_end_time:.2f}")
            print(f"[TIMING] Audio upload took {upload_duration:.2f} seconds (BLOCKING)")
            print(f"[TIMING] Next step will start at {time.time():.2f}")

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
                    # INSTRUMENTATION: Time the vocals upload
                    vocals_upload_start = time.time()
                    print(f"[TIMING] Starting vocals upload at {vocals_upload_start:.2f}")
                    
                    await self.artifact_service.upload_artifact(
                        vocals_path, video_id, ArtifactType.VOCALS 
                    )
                    
                    vocals_upload_end = time.time()
                    vocals_duration = vocals_upload_end - vocals_upload_start
                    print(f"[TIMING] Vocals upload took {vocals_duration:.2f} seconds (BLOCKING)")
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
                # INSTRUMENTATION: Time subtitle uploads (both SRT and JSON)
                srt_start = time.time()
                print(f"[TIMING] Starting SRT upload at {srt_start:.2f}")
                
                await self.artifact_service.upload_artifact(
                    srt_path, video_id, ArtifactType.SUBTITLES_SRT
                )
                
                srt_end = time.time()
                print(f"[TIMING] SRT upload took {srt_end - srt_start:.2f} seconds (BLOCKING)")
                
                json_start = time.time()
                print(f"[TIMING] Starting JSON upload at {json_start:.2f}")
                
                await self.artifact_service.upload_artifact(
                    json_path, video_id, ArtifactType.SUBTITLES_JSON
                )
                
                json_end = time.time()
                print(f"[TIMING] JSON upload took {json_end - json_start:.2f} seconds (BLOCKING)")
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
                    # INSTRUMENTATION: Time summary upload
                    summary_start = time.time()
                    print(f"[TIMING] Starting summary upload at {summary_start:.2f}")
                    
                    await self.artifact_service.upload_artifact(
                        summary_path, video_id, ArtifactType.SUBTITLES_SUMMARY
                    )
                    
                    summary_end = time.time()
                    print(f"[TIMING] Summary upload took {summary_end - summary_start:.2f} seconds (BLOCKING)")
                    print(f"Uploaded summary artifact: {summary_path}")

                progress = progress_tracker.complete_step(ProcessingStep.GENERATE_SUMMARY)
            
            processed_srt_path = srt_path  # Default to original SRT
            
            if config.llm.enhancer.enabled:
                progress = progress_tracker.get_step_progress(ProcessingStep.ENHANCE_SUBTITLES, 0)
                await self.callback_service.update_progress(
                    video_id, "Enhancing subtitles", progress
                )

                enhanced_json_path = await self._enhance_subtitles(json_path, work_dir, config, summary_content)
                
                # INSTRUMENTATION: Time enhanced subtitles upload
                enhanced_start = time.time()
                print(f"[TIMING] Starting enhanced JSON upload at {enhanced_start:.2f}")
                
                await self.artifact_service.upload_artifact(
                    enhanced_json_path, video_id, ArtifactType.SUBTITLES_JSON_ENHANCED
                )
                
                enhanced_end = time.time()
                print(f"[TIMING] Enhanced JSON upload took {enhanced_end - enhanced_start:.2f} seconds (BLOCKING)")
                # Convert enhanced JSON to SRT for final video
                processed_srt_path = convert_json_to_srt(enhanced_json_path, work_dir)
                progress = progress_tracker.complete_step(ProcessingStep.ENHANCE_SUBTITLES)
                
            if config.llm.translator.enabled and config.llm.translator.target_language:
                progress = progress_tracker.get_step_progress(ProcessingStep.TRANSLATE_SUBTITLES, 0)
                await self.callback_service.update_progress(
                    video_id, "Translating subtitles", progress
                )

                translated_json_path = await self._translate_subtitles(json_path, work_dir, config, summary_content)
                
                # INSTRUMENTATION: Time translated subtitles upload
                translated_start = time.time()
                print(f"[TIMING] Starting translated JSON upload at {translated_start:.2f}")
                
                await self.artifact_service.upload_artifact(
                    translated_json_path, video_id, ArtifactType.SUBTITLES_JSON_TRANSLATED
                )
                
                translated_end = time.time()
                print(f"[TIMING] Translated JSON upload took {translated_end - translated_start:.2f} seconds (BLOCKING)")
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
                video_path, processed_srt_path, work_dir
            )
            
            # INSTRUMENTATION: Time final video upload (likely the longest)
            final_video_start = time.time()
            print(f"[TIMING] Starting final video upload at {final_video_start:.2f}")
            
            await self.artifact_service.upload_artifact(
                final_video_path, video_id, ArtifactType.FINAL_VIDEO
            )
            
            final_video_end = time.time()
            final_video_duration = final_video_end - final_video_start
            print(f"[TIMING] Final video upload took {final_video_duration:.2f} seconds (BLOCKING)")
            print(f"[TIMING] This was likely the longest upload, proving all uploads are synchronous")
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
    
