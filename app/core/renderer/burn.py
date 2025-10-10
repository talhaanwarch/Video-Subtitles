import shlex
from core.utils import _run_cmd
from core.renderer.utils import  _srt_time_to_ass_time
from core.renderer.fonts import (
    validate_font_for_language,
    get_font_installation_command,
    get_language_fonts,
    is_font_available
)
from core.utils.logger import logger
import tempfile
import os

def add_subtitles_burn(input_video: str, srt_file: str, output_path: str, box_opacity: float = 0.6, font_name: str = "Arial", font_size: int = 20, target_language: str = "english", logo_path: str = None) -> str:
    """
    Burn subtitles into video with a semi-transparent background overlay and optional logo.

    Args:
        input_video: Path to input video file
        srt_file: Path to SRT subtitle file
        output_path: Path for output video file
        box_opacity: Opacity of the background box (0.0 to 1.0, default 0.6)
        font_name: Font family for subtitles (default "Arial")
        font_size: Font size for subtitles (default 20)
        target_language: Target language for font optimization (default "english")
        logo_path: Path to logo image file (optional, default None)

    Returns:
        Path to the output video file
    """
    # Use enhanced font validation with language-specific fallbacks
    # Ensure logo_path is set to the correct relative path if not provided
    # Assume the logo is in the same directory as this script
    current_dir = os.path.dirname(os.path.abspath(__file__))
    logo_path = os.path.join(current_dir, "logo.png")
    logger.info(f"Logo path: {logo_path}")
    
    font_result = validate_font_for_language(font_name, target_language)
    
    if font_result.warning_message:
        logger.warning(font_result.warning_message)
    
    # If selected font is not language-specific, suggest installing language fonts
    if not font_result.is_language_specific:
        missing_fonts = [f for f in get_language_fonts(target_language) if not is_font_available(f)]
        if missing_fonts:
            install_cmd = get_font_installation_command(missing_fonts)
            logger.info(f"Language-specific fonts missing. To install them, run: {install_cmd}")
    
    font_name = font_result.font_name
    logger.info(f"Using font '{font_name}' for {target_language} subtitles")

    # Create a temporary ASS file with proper background styling
    with tempfile.NamedTemporaryFile(mode='w', suffix='.ass', delete=False, encoding='utf-8') as temp_ass:
        temp_ass_path = temp_ass.name
        
        # Read the SRT file
        with open(srt_file, 'r', encoding='utf-8') as srt:
            srt_content = srt.read()
        
        # Calculate alpha value for background (0-255, where 0=transparent, 255=opaque)
        alpha_value = int(box_opacity * 255)
        alpha_hex = f"{alpha_value:02X}"
        
        # Write ASS header with proper styling for unified background
        # Using BorderStyle=4 with proper settings for background box
        temp_ass.write(f"""[Script Info]
Title: Enhanced Subtitles
ScriptType: v4.00+

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,{font_name},{font_size},&Hffffff,&Hffffff,&H00000000,&H{alpha_hex}000000,0,0,0,0,100,100,0,0,4,2,0,2,10,10,40,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text

""")
        
      
        lines = srt_content.strip().split('\n\n')
        for block in lines:
            if not block.strip():
                continue
            
            parts = block.split('\n')
            if len(parts) >= 3:
                # Skip subtitle number
                time_line = parts[1]
                text_lines = parts[2:]
                
                # Parse time codes
                if ' --> ' in time_line:
                    start_time, end_time = time_line.split(' --> ')
                    
                    # Convert SRT time format to ASS time format
                    start_ass = _srt_time_to_ass_time(start_time)
                    end_ass = _srt_time_to_ass_time(end_time)
                    
                    # Join all text lines with ASS line break
                    text = '\\N'.join(text_lines)
                    # Clean up any HTML-like tags
                    text = text.replace('<', '').replace('>', '')
                    
                    # Add background box using ASS tags
                    # {\1a&H00&} sets background to fully opaque
                    # {\3a&H00&} sets outline to fully opaque
                    # {\4a&H[alpha]&} sets shadow/background alpha
                    text_with_bg = f"{{\\1a&H00&\\3a&H00&\\4a&H{alpha_hex}&}}{text}"
                    
                    # Write ASS dialogue line
                    temp_ass.write(f"Dialogue: 0,{start_ass},{end_ass},Default,,0,0,0,,{text_with_bg}\n")
    
    try:
        # Build FFmpeg command based on whether logo is provided
        if logo_path and os.path.exists(logo_path):
            logger.info(f"Adding logo overlay from: {logo_path}")
            # Use complex filtergraph to combine subtitle burning and logo overlay
            # Position logo at bottom-right with 10px padding from edges
            vf = f"[0:v]ass={shlex.quote(temp_ass_path)}[sub];[1:v]scale=100:-1[logo];[sub][logo]overlay=main_w-overlay_w-10:main_h-overlay_h-10[video]"
            cmd = (
                f"ffmpeg -y -i {shlex.quote(input_video)} -i {shlex.quote(logo_path)} "
                f"-filter_complex {shlex.quote(vf)} -map [video] -map 0:a -c:a copy {shlex.quote(output_path)}"
            )
        else:
            logger.info("No logo provided, processing with subtitles only")
            # Use simple filter for subtitles only
            vf = f"ass={shlex.quote(temp_ass_path)}"
            cmd = (
                f"ffmpeg -y -i {shlex.quote(input_video)} -vf {vf} -c:a copy {shlex.quote(output_path)}"
            )
        
        _run_cmd(cmd)
        return output_path
    finally:
        # Clean up temporary file
        if os.path.exists(temp_ass_path):
            os.unlink(temp_ass_path) 