from typing import Dict, Any, List, Optional
from pathlib import Path


async def _save_subtitles( subtitles_data: Dict[str, Any], work_dir: Path) -> Optional[Path]:
    """Save subtitles in requested formats"""
    srt_path = None
    
    segments = subtitles_data.get("segments", [])
    

    srt_path = work_dir / "subtitles.srt"
    _write_srt(str(srt_path), segments)

    
    return srt_path

def _write_srt( path: str, segments: List[Dict[str, Any]]) -> None:
    """Your existing SRT writing function"""
    lines: List[str] = []
    for idx, seg in enumerate(segments, start=1):
        start = float(seg.get("start", 0))
        end = float(seg.get("end", start))
        text = str(seg.get("text", "")).strip()
        lines.append(str(idx))
        lines.append(f"{_seconds_to_srt_time(start)} --> {_seconds_to_srt_time(end)}")
        lines.append(text)
        lines.append("")
    
    with open(path, 'w', encoding='utf-8') as f:
        f.write("\n".join(lines))

def _seconds_to_srt_time( seconds: float) -> str:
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