import os
import traceback
from pathlib import Path

from models import ProcessVideoRequest, ArtifactType, CallbackData
from callback import CallbackService
from artifacts import ArtifactService

from core.audio.extract import _extract_audio
from core.subtitles.local_whisper import _generate_subtitles
from core.subtitles import _save_subtitles
from core.renderer import _create_final_video
from core.utils.download_video import _download_video
from core.utils.clean_files import _cleanup_files

class VideoProcessor:
    
    def __init__(self, callback_service: CallbackService, artifact_service: ArtifactService):
        self.callback_service = callback_service
        self.artifact_service = artifact_service
        self.temp_dir = os.getenv('TEMP_DIR', '/tmp/subtitle_processing')
        os.makedirs(self.temp_dir, exist_ok=True)

        # utils functions
        self._download_video = _download_video
        self._extract_audio = _extract_audio
        self._generate_subtitles = _generate_subtitles
        self._save_subtitles = _save_subtitles
        self._create_final_video = _create_final_video
        self._cleanup_files = _cleanup_files
       
    
    async def process_video(self, request: ProcessVideoRequest) -> None:
        """Main processing pipeline"""
        video_id = request.video_id
        
        try:
            # Create working directory
            work_dir = Path(self.temp_dir) / video_id
            work_dir.mkdir(parents=True, exist_ok=True)
            
            print(f"Starting processing for video: {video_id}")
            
            # Step 1: Download video
            await self.callback_service.update_progress(
                video_id, "Downloading video", 20
            )
            
            video_path = await _download_video(request.video_url, work_dir)
            
            # Step 2: Extract audio
            await self.callback_service.update_progress(
                video_id, "Extracting audio", 30
            )
            
            audio_path = await _extract_audio(video_path, work_dir)
            
            await self.artifact_service.upload_artifact(
                audio_path, video_id, ArtifactType.AUDIO
            )
            
            # Step 3: Generate subtitles
            await self.callback_service.update_progress(
                video_id, "Generating subtitles", 50
            )
            
            subtitles_data = await self._generate_subtitles(audio_path)
            
            # Save subtitle files
            srt_path = await self._save_subtitles(
                subtitles_data, work_dir
            )
            
            if srt_path:
                await self.artifact_service.upload_artifact(
                    srt_path, video_id, ArtifactType.SUBTITLES_SRT
                )
            
            # Step 4: Create final video
            await self.callback_service.update_progress(
                video_id, "Creating final video", 80
            )
            
            final_video_path = await self._create_final_video(
                request.config.video_output_format,
                video_path, srt_path, work_dir
            )
            
            await self.artifact_service.upload_artifact(
                final_video_path, video_id, ArtifactType.FINAL_VIDEO
            )
            
            # Step 5: Complete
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
    
