from typing import Dict, List
from enum import Enum
import time

class ProcessingStep(Enum):
    DOWNLOAD_VIDEO = "download_video"
    EXTRACT_AUDIO = "extract_audio"
    SEPARATE_VOCALS = "separate_vocals"
    GENERATE_SUBTITLES = "generate_subtitles"
    GENERATE_SUMMARY = "generate_summary"
    ENHANCE_SUBTITLES = "enhance_subtitles"
    TRANSLATE_SUBTITLES = "translate_subtitles"
    CREATE_FINAL_VIDEO = "create_final_video"

class ProgressTracker:
    
    STEP_WEIGHTS = {
        ProcessingStep.DOWNLOAD_VIDEO: 15,
        ProcessingStep.EXTRACT_AUDIO: 10,
        ProcessingStep.SEPARATE_VOCALS: 15,
        ProcessingStep.GENERATE_SUBTITLES: 30,
        ProcessingStep.GENERATE_SUMMARY: 5,
        ProcessingStep.ENHANCE_SUBTITLES: 10,
        ProcessingStep.TRANSLATE_SUBTITLES: 10,
        ProcessingStep.CREATE_FINAL_VIDEO: 25,
    }
    
    def __init__(self, config, is_audio_upload: bool = False):
        self.config = config
        self.is_audio_upload = is_audio_upload
        self.enabled_steps = self._determine_enabled_steps()
        self.total_weight = sum(self.STEP_WEIGHTS[step] for step in self.enabled_steps)
        self.completed_weight = 0
        self.current_step_index = 0
        self.step_start_times: Dict[ProcessingStep, float] = {}
        self.step_execution_times: Dict[ProcessingStep, float] = {}
        
    def _determine_enabled_steps(self) -> List[ProcessingStep]:
        steps = [ProcessingStep.DOWNLOAD_VIDEO]

        # If input is an audio upload, skip video->audio extraction
        if not self.is_audio_upload:
            steps.append(ProcessingStep.EXTRACT_AUDIO)
        
        if self.config.audio.separation.enabled:
            steps.append(ProcessingStep.SEPARATE_VOCALS)
            
        steps.append(ProcessingStep.GENERATE_SUBTITLES)
        # TODO: May be generate summary in any case 
        if (self.config.llm.enhancer.enabled or
            (self.config.llm.translator.enabled and self.config.llm.translator.target_language)):
            steps.append(ProcessingStep.GENERATE_SUMMARY)

        if self.config.llm.enhancer.enabled:
            steps.append(ProcessingStep.ENHANCE_SUBTITLES)

        if self.config.llm.translator.enabled and self.config.llm.translator.target_language:
            steps.append(ProcessingStep.TRANSLATE_SUBTITLES)
            
        # If input is audio upload, there is no final video to create
        if not self.is_audio_upload:
            steps.append(ProcessingStep.CREATE_FINAL_VIDEO)
        
        return steps
    
    def start_step(self, step: ProcessingStep):
        """Start tracking execution time for a step"""
        self.step_start_times[step] = time.time()
    
    def get_step_progress(self, step: ProcessingStep, step_completion_percent: int = 0) -> int:
        if step not in self.enabled_steps:
            return int((self.completed_weight / self.total_weight) * 100)
        
        # Start tracking time if not already started
        if step not in self.step_start_times:
            self.start_step(step)
            
        step_weight = self.STEP_WEIGHTS[step]
        current_step_progress = (step_weight * step_completion_percent) / 100
        total_progress = self.completed_weight + current_step_progress
        
        return min(int((total_progress / self.total_weight) * 100), 100)
    
    def complete_step(self, step: ProcessingStep) -> int:
        if step in self.enabled_steps:
            self.completed_weight += self.STEP_WEIGHTS[step]
            
            # Calculate execution time if step was started
            if step in self.step_start_times:
                execution_time = time.time() - self.step_start_times[step]
                self.step_execution_times[step] = execution_time / 60.0  # Convert to minutes
            
        return min(int((self.completed_weight / self.total_weight) * 100), 100)
    
    def get_enabled_steps(self) -> List[ProcessingStep]:
        return self.enabled_steps.copy()
    
    def get_step_execution_time(self, step: ProcessingStep) -> float:
        """Get execution time in minutes for a completed step"""
        return self.step_execution_times.get(step, 0.0)