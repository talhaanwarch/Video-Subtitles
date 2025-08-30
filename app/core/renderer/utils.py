def _is_font_available(font_name: str) -> bool:
    """Check if a font is available on the system using fc-list."""
    import subprocess
    try:
        result = subprocess.run(['fc-list', ':family'], capture_output=True, text=True, timeout=5)
        if result.returncode == 0:
            available_fonts = result.stdout.lower()
            return font_name.lower() in available_fonts
    except (subprocess.TimeoutExpired, FileNotFoundError):
        pass
    return False

def _srt_time_to_ass_time(srt_time: str) -> str:
    """Convert SRT time format (HH:MM:SS,mmm) to ASS time format (H:MM:SS.cc)"""
    # Remove any whitespace
    srt_time = srt_time.strip()
    
    # Parse SRT format: HH:MM:SS,mmm
    hh, mm, rest = srt_time.split(":", 2)
    ss, ms = rest.split(",")
    
    # Convert to ASS format: H:MM:SS.cc (centiseconds, not milliseconds)
    hours = int(hh)
    minutes = int(mm)
    seconds = int(ss)
    centiseconds = int(ms) // 10  # Convert milliseconds to centiseconds
    
    return f"{hours}:{minutes:02d}:{seconds:02d}.{centiseconds:02d}" 