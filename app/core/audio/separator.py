"""
Audio Separation Module

This module provides functionality to separate audio into different stems (vocals, instrumental, etc.)
using the python-audio-separator library. This is particularly useful for improving transcription
quality when there is background music or instrumental audio mixed with speech.
Files are automatically download to `/tmp/audio-separator-models`
"""

import os
import sys
import json
import subprocess
import shlex
from typing import Dict, List, Optional, Tuple
from pathlib import Path

from core.utils.logger import logger
try:
    from audio_separator.separator import Separator
except Exception as e:
    logger.error(f"Failed to import audio-separator: {e}")

from core.utils.logger import logger
from core.utils import check_gpu_availability, _run_cmd



class AudioSeparator:
    """
    Audio separation class that handles separating audio into different stems.
    
    This class provides methods to separate audio files into vocals and instrumental
    tracks, which can improve transcription quality when dealing with music or
    background audio.
    """
    
    def __init__(self, 
                 output_dir: Optional[str] = None,
                 model_name: str = "Roformer Model: BS-Roformer-Viperx-1297",
                 output_format: str = "WAV",
                 sample_rate: int = 16000,
                 auto_select_best: bool = False,
                 stem_type: str = "vocals"):
        """
        Initialize the AudioSeparator.
        
        Args:
            output_dir: Directory to save separated audio files
            model_name: Model name or filename to use for separation
            output_format: Output format for separated files (WAV, MP3, FLAC, etc.)
            sample_rate: Sample rate for output audio
            auto_select_best: Whether to automatically select the best model for the stem type
            stem_type: Stem type to use when auto_select_best is True (e.g., 'vocals', 'drums')
        """
      
        self.output_dir = output_dir
        self.output_format = output_format
        self.sample_rate = sample_rate
        self.stem_type = stem_type
        self.requested_model_name = model_name
        self.actual_model_info = None
        self.model_switched = False
 
        # Handle model selection
        if auto_select_best:
            logger.debug(f"Auto-selecting best model for stem type: {stem_type}")
            best_model = self.get_best_model_for_stem(stem_type)
            if best_model:
                self.model_filename = best_model["filename"]
                self.actual_model_info = best_model
                logger.debug(f"Selected best model: {best_model['name']} (SDR: {best_model['sdr']})")
            else:
                logger.warning(f"No models found for stem type '{stem_type}', using default")
                self.model_filename = self._get_model_filename(model_name)
        else:
            # Get filename from model name
            self.model_filename = self._get_model_filename(model_name)
            
            # Validate the provided model
            is_valid, model_info = self.validate_model(self.model_filename)
            if is_valid:
                self.actual_model_info = model_info
                logger.debug(f"Using model: {model_info['name']} (SDR: {model_info['sdr']})")
            else:
                logger.warning(f"Model '{model_name}' not found in available models")
                logger.debug(f"Automatically switching to best model for stem type: {stem_type}")
                
                # Switch to best model for the specified stem type
                best_model = self.get_best_model_for_stem(stem_type)
                if best_model:
                    self.model_filename = best_model["filename"]
                    self.actual_model_info = best_model
                    self.model_switched = True
                    logger.debug(f"Switched to best model: {best_model['name']} (SDR: {best_model['sdr']})")
                else:
                    logger.warning(f"No models found for stem type '{stem_type}', using default model")
                    # Keep the original model_filename as fallback
        
        # Initialize the separator
        self.separator = None
        self._initialize_separator()
    
    def _get_model_filename(self, model_identifier: str) -> str:
        """
        Get model filename from model name or return the identifier if it's already a filename.
        
        Args:
            model_identifier: Model name or filename
            
        Returns:
            Model filename
        """
        # Get available models
        available_models = self.get_available_models()
        
        # Check if it's a known model name
        for model in available_models:
            if model_identifier.lower() == model["name"].lower():
                return model["filename"]
        
        # If not found in available models, assume it's already a filename
        return model_identifier

    def _initialize_separator(self):
        """Initialize the audio separator with the specified configuration."""
        try:
            # Configure separator parameters
            separator_params = {
                "output_dir": self.output_dir,
                "output_format": self.output_format,
                "sample_rate": self.sample_rate,
                "use_autocast": check_gpu_availability(),  # Only use autocast for GPU
            }
            
            # Remove None values
            separator_params = {k: v for k, v in separator_params.items() if v is not None}
            model_file_dir = os.path.join(os.path.dirname(__file__), '..', '..', 'model_weights') 
            # Log the model_file_dir and check if it exists and is not empty
            # Ensure the model directory exists; create it if it doesn't
            if not os.path.isdir(model_file_dir):
                os.makedirs(model_file_dir, exist_ok=True)
                logger.warning(f"Model directory did not exist and was created: {os.path.abspath(model_file_dir)}")
            files_in_dir = os.listdir(model_file_dir)
            if not files_in_dir:
                logger.warning(f"Model directory is empty: {os.path.abspath(model_file_dir)}")
            else:
                logger.info(f"Model directory present and not empty: {os.path.abspath(model_file_dir)}")
            separator_params['model_file_dir'] = model_file_dir
            self.separator = Separator(**separator_params)
            
            # Load the model
            logger.debug(f"Loading audio separation model: {self.model_filename}")
            self.separator.load_model(model_filename=self.model_filename)
            logger.debug("Audio separation model loaded successfully")
            
        except Exception as e:
            logger.error(f"Failed to initialize audio separator: {e}")
            raise
    
    def get_available_models(self, filter_stem: Optional[str] = None, limit: Optional[int] = None) -> List[Dict[str, str]]:
        """
        Get list of available separation models using audio-separator CLI.
        
        Args:
            filter_stem: Filter models by stem type (e.g., 'vocals', 'drums')
            limit: Limit number of results returned
            
        Returns:
            List of dictionaries containing model information
        """
        try:
            # Build the command
            cmd = ["audio-separator", "-l", "--list_format=json"]
            
            if filter_stem:
                cmd.extend(["--list_filter", filter_stem])
            
            if limit:
                cmd.extend(["--list_limit", str(limit)])
            
            logger.debug(f"Executing command: {' '.join(cmd)}")
            
            # Execute the command
            result = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                check=True
            )
            
            # Parse JSON output
            models_data = json.loads(result.stdout)
            
            # Transform the data to match our expected format
            models = []
            
            # The JSON structure has models organized by architecture (VR, MDX, Demucs, MDXC)
            # Each architecture contains multiple models
            models_dict = {}
            
            # Flatten the nested structure
            for arch_name, arch_models in models_data.items():
                if isinstance(arch_models, dict):
                    for model_name, model_info in arch_models.items():
                        if isinstance(model_info, dict) and "filename" in model_info:
                            models_dict[model_name] = model_info
            
            for model_name, model_info in models_dict.items():
                # Extract stems from the model info
                stems = model_info.get("stems", [])
                
                # Extract SDR values from scores
                scores = model_info.get("scores", {})
                sdr_values = []
                
                for stem_type, score_data in scores.items():
                    if isinstance(score_data, dict) and "SDR" in score_data:
                        sdr_values.append(str(score_data["SDR"]))
                
                # Use the highest SDR value as the model's SDR
                best_sdr = max(sdr_values) if sdr_values else "N/A"
                
                models.append({
                    "filename": model_info.get("filename", ""),
                    "name": model_name,
                    "stems": stems,
                    "sdr": best_sdr,
                    "target_stem": model_info.get("target_stem", ""),
                    "download_files": model_info.get("download_files", [])
                })
            
            logger.debug(f"Found {len(models)} available models")
            return models
            
        except subprocess.CalledProcessError as e:
            logger.error(f"audio-separator command failed: {e}")
            logger.error(f"stderr: {e.stderr}")
            return []
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse JSON output from audio-separator: {e}")
            return []
        except Exception as e:
            logger.error(f"Failed to get available models: {e}")
            return []
    
    def get_best_models_for_stem(self, stem_type: str, limit: int = 5) -> List[Dict[str, str]]:
        """
        Get the best performing models for a specific stem type.
        
        Args:
            stem_type: The stem type to filter for (e.g., 'vocals', 'drums')
            limit: Number of top models to return
            
        Returns:
            List of dictionaries containing model information, sorted by SDR
        """
        models = self.get_available_models(filter_stem=stem_type, limit=limit)
        
        # Sort by SDR value (highest first)
        def sort_key(model):
            try:
                return float(model.get("sdr", "0"))
            except (ValueError, TypeError):
                return 0.0
        
        return sorted(models, key=sort_key, reverse=True)
    
    def validate_model(self, model_identifier: str) -> Tuple[bool, Optional[Dict[str, str]]]:
        """
        Validate if a model is available by name or filename.
        
        Args:
            model_identifier: Model name or filename to validate
            
        Returns:
            Tuple of (is_valid, model_info) where model_info is None if not found
        """
        try:
            available_models = self.get_available_models()
            for model in available_models:
                # Check by name or filename
                if (model_identifier.lower() == model["name"].lower() or 
                    model_identifier == model["filename"]):
                    return True, model
            
            return False, None
            
        except Exception as e:
            logger.error(f"Failed to validate model {model_identifier}: {e}")
            return False, None
    
    def get_best_model_for_stem(self, stem_type: str = "vocals") -> Optional[Dict[str, str]]:
        """
        Get the best performing model for a specific stem type.
        
        Args:
            stem_type: The stem type to get best model for (e.g., 'vocals', 'drums')
            
        Returns:
            Best model information or None if no models found
        """
        try:
            best_models = self.get_best_models_for_stem(stem_type=stem_type, limit=1)
            return best_models[0] if best_models else None
        except Exception as e:
            logger.error(f"Failed to get best model for stem {stem_type}: {e}")
            return None

    def separate_audio(self, 
                       audio_path: str, 
                       output_names: Optional[Dict[str, str]] = None,
                       compress_output: bool = False,
                       compression_format: str = "mp3",
                       compression_bitrate: str = "128k") -> Dict[str, str]:
        """
        Separate audio into vocals and instrumental tracks.
        
        Args:
            audio_path: Path to the input audio file
            output_names: Custom names for output files
            compress_output: If True, compress the output files after separation (default: False)
            compression_format: Format for compression if compress_output is True (mp3, flac, opus, aac)
            compression_bitrate: Bitrate for compression if compress_output is True (e.g., "128k", "192k")
            
        Returns:
            Dictionary with paths to separated audio files
        """
        if not os.path.exists(audio_path):
            raise FileNotFoundError(f"Audio file not found: {audio_path}")
        
        if self.separator is None:
            raise RuntimeError("Audio separator not initialized")
        
        try:
            logger.debug(f"Starting audio separation for: {audio_path}")
            
            # Set custom output names if provided
            if output_names is None:
                # Default output names
                base_name = Path(audio_path).stem
                output_names = {
                    "Vocals": f"{base_name}_vocals",
                    "Instrumental": f"{base_name}_instrumental"
                }
            
            # Perform separation
            # The audio_separator library expects a list of paths, not a single path
            output_files = self.separator.separate([audio_path], output_names)
            
            logger.debug(f"Audio separation completed. Output files: {output_files}")
            
            # The separator returns a list of file paths, so we need to map them to stem types
            # We need to examine the actual filenames to determine which is which
            result = {}
            if isinstance(output_files, list):
                # Map the output files based on their actual filenames, not order
                for file_path in output_files:
                    filename = os.path.basename(file_path)
                    # Ensure we return absolute paths
                    if not os.path.isabs(file_path):
                        file_path = os.path.join(self.output_dir, file_path)
                    
                    # Compress if requested
                    if compress_output:
                        try:
                            compressed_path = self.compress_audio(
                                audio_path=file_path,
                                format=compression_format,
                                bitrate=compression_bitrate,
                                replace_original=True
                            )
                            file_path = compressed_path
                            logger.debug(f"Compressed separated audio: {filename}")
                        except Exception as e:
                            logger.warning(f"Failed to compress {filename}, using original: {e}")
                    
                    # Determine stem type based on filename
                    if "vocal" in filename.lower():
                        result["vocals"] = file_path
                    elif "instrumental" in filename.lower():
                        result["instrumental"] = file_path
                    else:
                        # Fallback: try to match with output_names
                        for i, stem_type in enumerate(output_names.keys()):
                            if i < len(output_files):
                                result[stem_type.lower()] = file_path
                                break
            elif isinstance(output_files, dict):
                # If it's already a dictionary, ensure absolute paths and normalize keys
                for k, v in output_files.items():
                    abs_path = v if os.path.isabs(v) else os.path.join(self.output_dir, v)
                    
                    # Compress if requested
                    if compress_output:
                        try:
                            compressed_path = self.compress_audio(
                                audio_path=abs_path,
                                format=compression_format,
                                bitrate=compression_bitrate,
                                replace_original=True
                            )
                            abs_path = compressed_path
                            logger.debug(f"Compressed separated audio: {k}")
                        except Exception as e:
                            logger.warning(f"Failed to compress {k}, using original: {e}")
                    
                    result[k.lower()] = abs_path
            else:
                # Fallback for unexpected return types
                result = {"output": str(output_files)}
            
            return result
            
        except Exception as e:
            logger.error(f"Audio separation failed: {e}")
            raise
    
    def get_model_info(self) -> Dict[str, any]:
        """
        Get information about the model being used.
        
        Returns:
            Dictionary with model information including whether it was switched
        """
        return {
            "requested_model": self.requested_model_name,
            "actual_model": self.actual_model_info,
            "model_filename": self.model_filename,
            "model_switched": self.model_switched,
            "stem_type": self.stem_type
        }
    
    def compress_audio(self, 
                       audio_path: str,
                       output_path: Optional[str] = None,
                       format: str = "mp3",
                       bitrate: str = "128k",
                       sample_rate: Optional[int] = None,
                       mono: bool = False,
                       replace_original: bool = False) -> str:
        """
        Compress an audio file to reduce its size.
        
        Args:
            audio_path: Path to the input audio file
            output_path: Path for the compressed output file (optional)
            format: Output format (mp3, flac, opus, aac). Default: mp3
            bitrate: Bitrate for compressed audio (e.g., "128k", "arguments for codec"). Default: 128k
            sample_rate: Sample rate for output audio (None to keep original)
            mono: Convert to mono channel (default: False, keeps original channels)
            replace_original: If True, replace original file with compressed version
            
        Returns:
            Path to the compressed audio file
        """
        if not os.path.exists(audio_path):
            raise FileNotFoundError(f"Audio file not found: {audio_path}")
        
        input_path = Path(audio_path)
        
        # Determine output path
        if replace_original:
            # Use same base name with new extension matching the format
            final_path = str(input_path.parent / f"{input_path.stem}.{format}")
            # Only use temp file if input and output are the same (same extension)
            if final_path == audio_path:
                output_path = str(input_path.parent / f"{input_path.stem}.tmp.{format}")
            else:
                output_path = final_path
        elif output_path is None:
            # Create output path based on input path with new extension
            output_path = str(input_path.parent / f"{input_path.stem}_compressed.{format}")
        else:
            output_path = str(output_path)
        
        try:
            logger.debug(f"Compressing audio file: {audio_path} -> {output_path}")
            
            # Build ffmpeg command based on format
            cmd_parts = ["ffmpeg", "-y", "-i", shlex.quote(audio_path)]
            
            # Set audio codec based on format
            if format.lower() == "mp3":
                cmd_parts.extend(["-c:a", "libmp3lame", "-b:a", bitrate])
            elif format.lower() == "flac":
                cmd_parts.extend(["-c:a", "flac", "-compression_level", "8"])
            elif format.lower() == "opus":
                cmd_parts.extend(["-c:a", "libopus", "-b:a", bitrate])
            elif format.lower() == "aac":
                cmd_parts.extend(["-c:a", "aac", "-b:a", bitrate])
            else:
                logger.warning(f"Unknown format '{format}', using MP3 with bitrate {bitrate}")
                cmd_parts.extend(["-c:a", "libmp3lame", "-b:a", bitrate])
            
            # Set sample rate if specified
            if sample_rate:
                cmd_parts.extend(["-ar", str(sample_rate)])
            
            # Set channels (mono if requested)
            if mono:
                cmd_parts.extend(["-ac", "1"])
            
            # Add output path
            cmd_parts.append(shlex.quote(output_path))
            
            # Execute compression
            cmd = " ".join(cmd_parts)
            _run_cmd(cmd)
            
            # Get file sizes for logging
            original_size = os.path.getsize(audio_path) / (1024 * 1024)  # MB
            compressed_size = os.path.getsize(output_path) / (1024 * 1024)  # MB
            compression_ratio = (1 - compressed_size / original_size) * 100 if original_size > 0 else 0
            
            logger.info(f"Audio compression completed: {original_size:.2f}MB -> {compressed_size:.2f}MB "
                       f"({compression_ratio:.1f}% reduction)")
            
            # Replace original if requested
            if replace_original:
                # If we used a temp file (same extension case), replace original
                if output_path != final_path:
                    if os.path.exists(audio_path):
                        os.remove(audio_path)
                    os.replace(output_path, final_path)
                # If final_path is different from audio_path (different extension), delete original
                # (output_path already equals final_path, so we just need to remove original)
                elif final_path != audio_path and os.path.exists(audio_path):
                    os.remove(audio_path)
                
                logger.debug(f"Replaced original file with compressed version: {final_path}")
                return final_path
            
            return output_path
            
        except Exception as e:
            logger.error(f"Audio compression failed: {e}")
            # Clean up output file if it exists and compression failed
            if os.path.exists(output_path) and output_path != audio_path:
                try:
                    os.remove(output_path)
                except:
                    pass
            raise



def compress_audio_file(audio_path: str,
                        output_path: Optional[str] = None,
                        format: str = "mp3",
                        bitrate: str = "128k",
                        sample_rate: Optional[int] = None,
                        mono: bool = False,
                        replace_original: bool = False) -> str:
    """
    Convenience function to compress an audio file.
    
    Args:
        audio_path: Path to the input audio file
        output_path: Path for the compressed output file (optional)
        format: Output format (mp3, flac, opus, aac). Default: mp3
        bitrate: Bitrate for compressed audio (e.g., "128k", "192k"). Default: 128k
        sample_rate: Sample rate for output audio (None to keep original)
        mono: Convert to mono channel (default: False, keeps original channels)
        replace_original: If True, replace original file with compressed version
        
    Returns:
        Path to the compressed audio file
    """
    separator = AudioSeparator()
    return separator.compress_audio(
        audio_path=audio_path,
        output_path=output_path,
        format=format,
        bitrate=bitrate,
        sample_rate=sample_rate,
        mono=mono,
        replace_original=replace_original
    )


def separate_vocals(audio_path: Path, 
                       output_dir: Optional[Path] = None,
                       model_name: str = "Roformer Model: BS-Roformer-Viperx-1297",
                       output_format: str = "WAV",
                       sample_rate: int = 16000,
                       auto_select_best: bool = False,
                       stem_type: str = "vocals") -> Dict[str, str]:
    """
    Convenience function to separate a single audio file.
    
    Args:
        audio_path: Path to the input audio file
        output_dir: Directory to save separated audio files
        model_name: Model name or filename to use for separation
        output_format: Output format for separated files
        sample_rate: Sample rate for output audio
        auto_select_best: Whether to automatically select the best model for the stem type
        stem_type: Stem type to use when auto_select_best is True (e.g., 'vocals', 'drums')
        
    Returns:
        Dictionary with paths to separated audio files
    """

    separator = AudioSeparator(
        output_dir=str(output_dir),
        model_name=model_name,
        output_format=output_format,
        sample_rate=sample_rate,
        auto_select_best=auto_select_best,
        stem_type=stem_type
    )
    
    # Log model information
    model_info = separator.get_model_info()
    if model_info["model_switched"]:
        logger.debug(f"Model switched from '{model_info['requested_model']}' to '{model_info['actual_model']['name']}'")
    output_files = separator.separate_audio(str(audio_path))

    return Path(output_files['vocals'])


def list_available_models(filter_stem: Optional[str] = None, limit: Optional[int] = None) -> List[Dict[str, str]]:
    """
    List available audio separation models.
    
    Args:
        filter_stem: Filter models by stem type (e.g., 'vocals', 'drums')
        limit: Limit number of results returned
        
    Returns:
        List of dictionaries containing model information
    """
    separator = AudioSeparator()
    return separator.get_available_models(filter_stem=filter_stem, limit=limit)


def print_available_models(filter_stem: Optional[str] = None, limit: Optional[int] = None):
    """
    Print available models in a formatted way.
    
    Args:
        filter_stem: Filter models by stem type
        limit: Limit number of results
    """
    models = list_available_models(filter_stem=filter_stem, limit=limit)
    
    if not models:
        logger.info("No models found.")
        return
    
    header = f"Available Audio Separation Models{f' (filtered by stem: {filter_stem})' if filter_stem else ''}:"
    separator_line = "=" * 80
    logger.info("\n" + header)
    logger.info(separator_line)
    
    for i, model in enumerate(models, 1):
        logger.info(f"{i:3d}. {model['name']}")
        logger.info(f"     Filename: {model['filename']}")
        logger.info(f"     Stems: {', '.join(model['stems']) if model['stems'] else 'N/A'}")
        logger.info(f"     SDR: {model['sdr']}")
        logger.info(f"     Target: {model['target_stem'] if model['target_stem'] else 'N/A'}")


