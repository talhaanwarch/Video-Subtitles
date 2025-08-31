import subprocess


def get_video_duration(video_path: str) -> int:
    """Extract video duration using ffprobe"""
    cmd = [
        'ffprobe', '-v', 'quiet',
        '-show_entries', 'format=duration',
        '-of', 'csv=p=0',
        str(video_path)
    ]
    
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        raise Exception(f"Failed to get video duration: {result.stderr}")
    
    duration = float(result.stdout.strip())
    return round(duration)