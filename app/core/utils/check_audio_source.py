from models import ProcessingConfig
import os
# Determine input type using config.media and fallback to URL extension
from typing import Tuple, Optional

def audio_source_info(url: str, config: ProcessingConfig) -> Tuple[bool, Optional[str], Optional[str]]:
    mime_type = None
    if getattr(config, 'media', None):
        try:
            mime_type = config.media.get('mime_type') if isinstance(config.media, dict) else None
        except Exception:
            mime_type = None
    if mime_type and mime_type.startswith('audio/'):
        return True, mime_type, ext_from_mime(mime_type, url)
    try:
        path = str(url).split('?')[0].lower()
        if any(path.endswith(ext) for ext in ['.wav', '.mp3', '.m4a', '.flac', '.ogg', '.aac', '.opus', '.wma']):
            # Try to infer extension from path
            ext = os.path.splitext(path)[1] or None
            return True, None, ext
        else:
            return False, None, None
    except Exception:
        return False, None, None

def ext_from_mime(mime: str | None, url_path: str) -> str:
    mapping = {
        'audio/wav': '.wav', 'audio/wave': '.wav', 'audio/x-wav': '.wav',
        'audio/mpeg': '.mp3', 'audio/mp3': '.mp3',
        'audio/aac': '.aac',
        'audio/flac': '.flac',
        'audio/ogg': '.ogg',
        'audio/opus': '.opus',
        'audio/webm': '.webm',
        'audio/mp4': '.m4a', 'audio/x-m4a': '.m4a',
        'audio/x-ms-wma': '.wma'
    }
    if mime and mime in mapping:
        return mapping[mime]
    return os.path.splitext(url_path.split('?')[0])[1] or '.wav'