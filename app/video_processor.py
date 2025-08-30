import os
import shlex
import subprocess
import tempfile
import json
from pathlib import Path
from typing import Dict, Any, List, Optional
import requests
from faster_whisper import WhisperModel

from models import ProcessVideoRequest, ArtifactType, CallbackData
from callback import CallbackService
from artifacts import ArtifactService

class VideoProcessor:
    
    def __init__(self, callback_service: CallbackService, artifact_service: ArtifactService):
        self.callback_service = callback_service
        self.artifact_service = artifact_service
        self.temp_dir = os.getenv('TEMP_DIR', '/tmp/subtitle_processing')
        os.makedirs(self.temp_dir, exist_ok=True)
    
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
            
            video_path = await self._download_video(request.video_url, work_dir)
            
            # Step 2: Extract audio
            await self.callback_service.update_progress(
                video_id, "Extracting audio", 30
            )
            
            audio_path = await self._extract_audio(video_path, work_dir)
            await self.artifact_service.upload_artifact(
                audio_path, video_id, ArtifactType.AUDIO
            )
            
            # Step 3: Generate subtitles
            await self.callback_service.update_progress(
                video_id, "Generating subtitles", 50
            )
            
            subtitles_data = await self._generate_subtitles(audio_path)
            
            # Save subtitle files
            srt_path, json_path = await self._save_subtitles(
                subtitles_data, work_dir, request.config.subtitle_format
            )
            
            if srt_path:
                await self.artifact_service.upload_artifact(
                    srt_path, video_id, ArtifactType.SUBTITLES_SRT
                )
            
            if json_path:
                await self.artifact_service.upload_artifact(
                    json_path, video_id, ArtifactType.SUBTITLES_JSON
                )
            
            # Step 4: Create final video
            await self.callback_service.update_progress(
                video_id, "Creating final video", 80
            )
            
            final_video_path = await self._create_final_video(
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
            await self.callback_service.update_error(video_id, error_msg)
            
        finally:
            # Cleanup
            await self._cleanup_files(work_dir)
    
    async def _download_video(self, video_url: str, work_dir: Path) -> Path:
        """Download video from URL"""
        video_path = work_dir / "input_video.mp4"
        
        response = requests.get(video_url, stream=True)
        response.raise_for_status()
        
        with open(video_path, 'wb') as f:
            for chunk in response.iter_content(chunk_size=8192):
                f.write(chunk)
        
        return video_path
    
    async def _extract_audio(self, video_path: Path, work_dir: Path) -> Path:
        """Extract audio from video using your existing function"""
        audio_path = work_dir / "audio.wav"
        
        # Using your existing extract_audio function
        self._extract_audio_ffmpeg(str(video_path), str(audio_path))
        
        return audio_path
    
    def _extract_audio_ffmpeg(self, input_video_path: str, output_audio_path: str, 
                             sample_rate_hz: int = 16000, mono: bool = True) -> str:
        """Your existing audio extraction function"""
        channels_arg = "-ac 1" if mono else ""
        cmd = (
            f"ffmpeg -y -i {shlex.quote(input_video_path)} -vn -acodec pcm_s16le "
            f"-ar {sample_rate_hz} {channels_arg} {shlex.quote(output_audio_path)}"
        )
        self._run_cmd(cmd)
        return output_audio_path
    
    def _run_cmd(self, command: str) -> None:
        """Your existing command runner"""
        process = subprocess.run(
            shlex.split(command), 
            stdout=subprocess.PIPE, 
            stderr=subprocess.STDOUT
        )
        if process.returncode != 0:
            output = process.stdout.decode("utf-8", errors="ignore")
            print(f"Command failed: {command}")
            print(f"Output: {output}")
            raise RuntimeError(f"Command failed: {command}")
    
    async def _generate_subtitles(self, audio_path: Path) -> Dict[str, Any]:
        """Generate subtitles using your existing transcription function"""
        return self._transcribe_with_local_whisper(str(audio_path))
    
    def _transcribe_with_local_whisper(self, audio_path: str) -> Dict[str, Any]:
        """Your existing transcription function"""
        model_name = "large-v3"
        language = "en"
        model = WhisperModel(model_name, device="auto", compute_type="float16")

        segments_iter, info = model.transcribe(
            audio_path,
            language=language,
            beam_size=5,
            word_timestamps=True,
        )

        segments: List[Dict[str, Any]] = []
        for seg in segments_iter:
            segments.append({
                "start": float(seg.start or 0.0),
                "end": float(seg.end or (seg.start or 0.0)),
                "text": (seg.text or "").strip(),
            })

        language = getattr(info, "language", None)
        return {"language": language, "segments": segments}
    
    async def _save_subtitles(self, subtitles_data: Dict[str, Any], work_dir: Path, 
                             format_type: str) -> tuple[Optional[Path], Optional[Path]]:
        """Save subtitles in requested formats"""
        srt_path = None
        json_path = None
        
        segments = subtitles_data.get("segments", [])
        
        if format_type in ['srt', 'both']:
            srt_path = work_dir / "subtitles.srt"
            self._write_srt(str(srt_path), segments)
        
        if format_type in ['json', 'both']:
            json_path = work_dir / "subtitles.json"
            with open(json_path, 'w') as f:
                json.dump(subtitles_data, f, indent=2)
        
        return srt_path, json_path
    
    def _write_srt(self, path: str, segments: List[Dict[str, Any]]) -> None:
        """Your existing SRT writing function"""
        lines: List[str] = []
        for idx, seg in enumerate(segments, start=1):
            start = float(seg.get("start", 0))
            end = float(seg.get("end", start))
            text = str(seg.get("text", "")).strip()
            lines.append(str(idx))
            lines.append(f"{self._seconds_to_srt_time(start)} --> {self._seconds_to_srt_time(end)}")
            lines.append(text)
            lines.append("")
        
        with open(path, 'w', encoding='utf-8') as f:
            f.write("\n".join(lines))
    
    def _seconds_to_srt_time(self, seconds: float) -> str:
        """Your existing time conversion function"""
        if seconds < 0:
            seconds = 0
        total_milliseconds = int(round(seconds * 1000))
        hours = total_milliseconds // 3600000
        remainder = total_milliseconds % 3600000
        minutes = remainder // 60000
        remainder = remainder % 60000
        secs = remainder // 1000
        millis = remainder % 1000
        return f"{hours:02d}:{minutes:02d}:{secs:02d},{millis:03d}"
    
    async def _create_final_video(self, video_path: Path, srt_path: Path, 
                                 work_dir: Path) -> Path:
        """Create final video with subtitles using your existing function"""
        final_video_path = work_dir / "final_video.mp4"
        
        self._add_subtitles_soft(
            str(video_path), 
            str(srt_path), 
            str(final_video_path)
        )
        
        return final_video_path
    
    def _add_subtitles_soft(self, input_video: str, srt_file: str, 
                           output_path: str, language: str = "eng") -> str:
        """Your existing subtitle embedding function"""
        cmd = (
            f"ffmpeg -y -i {shlex.quote(input_video)} -i {shlex.quote(srt_file)} "
            f"-c copy -c:s mov_text -metadata:s:s:0 language={shlex.quote(language)} "
            f"{shlex.quote(output_path)}"
        )
        self._run_cmd(cmd)
        return output_path
    
    async def _cleanup_files(self, work_dir: Path) -> None:
        """Clean up temporary files"""
        try:
            if work_dir.exists():
                import shutil
                shutil.rmtree(work_dir)
                print(f"Cleaned up temporary files for {work_dir.name}")
        except Exception as e:
            print(f"Error cleaning up files: {e}")