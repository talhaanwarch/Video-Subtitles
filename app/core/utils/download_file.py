import requests
from pathlib import Path


async def download_file(url: str, dest_path: Path) -> Path:
    """Download a file from a URL to the given destination path."""
    dest_path.parent.mkdir(parents=True, exist_ok=True)
    response = requests.get(url, stream=True)
    response.raise_for_status()

    with open(dest_path, 'wb') as f:
        for chunk in response.iter_content(chunk_size=8192):
            f.write(chunk)

    return dest_path


