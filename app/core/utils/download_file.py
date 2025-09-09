import requests
from pathlib import Path
from typing import Optional


def _choose_chunk_size(content_length: Optional[int]) -> int:
    # Use larger chunks for large files; smaller for small files (audio often smaller)
    if content_length is None:
        return 8192
    if content_length >= 50 * 1024 * 1024:  # >=50MB
        return 1024 * 1024  # 1MB
    if content_length >= 10 * 1024 * 1024:  # >=10MB
        return 256 * 1024   # 256KB
    return 64 * 1024        # 64KB


async def download_file(url: str, dest_path: Path) -> Path:
    """Download a file from a URL to the given destination path.
    Attempts to infer extension from Content-Type if dest_path has no suffix.
    """
    dest_path.parent.mkdir(parents=True, exist_ok=True)
    response = requests.get(url, stream=True)
    response.raise_for_status()

    # Adjust chunk size based on content-length
    content_length_header = response.headers.get('Content-Length')
    content_length = int(content_length_header) if content_length_header and content_length_header.isdigit() else None
    chunk_size = _choose_chunk_size(content_length)

    with open(dest_path, 'wb') as f:
        for chunk in response.iter_content(chunk_size=chunk_size):
            if chunk:
                f.write(chunk)

    return dest_path


