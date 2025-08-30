import shlex
from core.utils import _run_cmd

def _add_subtitles_soft( input_video: str, srt_file: str, 
                           output_path: str, language: str = "eng") -> str:
    """Your existing subtitle embedding function"""
    cmd = (
        f"ffmpeg -y -i {shlex.quote(input_video)} -i {shlex.quote(srt_file)} "
        f"-c copy -c:s mov_text -metadata:s:s:0 language={shlex.quote(language)} "
        f"{shlex.quote(output_path)}"
    )
    _run_cmd(cmd)
    return output_path