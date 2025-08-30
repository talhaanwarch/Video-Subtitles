from typing import Dict, Any, List, Optional
from pathlib import Path
import json

async def save_subtitles( subtitles_data: Dict[str, Any], work_dir: Path) -> Optional[Path]:
    """Save subtitles in requested formats"""
    srt_path = None
    json_path = None
    segments = subtitles_data.get("segments", [])
    json_path = work_dir / "subtitles.json"
    write_json(str(json_path), segments)

    srt_path = work_dir / "subtitles.srt"
    _write_srt(str(srt_path), segments)

    
    return json_path, srt_path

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


def write_json(path: str, data: Any) -> None:
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def read_json(path: str) -> Any:
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def convert_json_to_srt(json_path: Path, output_dir: Path) -> Path:
    """Convert JSON subtitles to SRT format"""
    segments = read_json(str(json_path))
    
    # Create SRT filename based on JSON filename
    srt_filename = json_path.stem + ".srt"
    srt_path = output_dir / srt_filename
    
    _write_srt(str(srt_path), segments)
    return srt_path
