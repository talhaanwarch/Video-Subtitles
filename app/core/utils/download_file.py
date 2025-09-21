import httpx
from pathlib import Path
from typing import Optional
import aiofiles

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

    # Use httpx.AsyncClient for async HTTP requests
    async with httpx.AsyncClient(timeout=httpx.Timeout(30.0, connect=10.0)) as client:
        try:
            async with client.stream("GET", url) as response:
                response.raise_for_status()

                # Adjust chunk size based on content-length
                content_length_header = response.headers.get('Content-Length')
                content_length = int(content_length_header) if content_length_header and content_length_header.isdigit() else None
                chunk_size = _choose_chunk_size(content_length)

                async with aiofiles.open(dest_path, 'wb') as f:
                    async for chunk in response.aiter_bytes(chunk_size=chunk_size):
                        if chunk:
                            await f.write(chunk)
        except httpx.TimeoutException as e:
            raise RuntimeError(f"Download timeout for {url}: {e}")
        except httpx.ConnectError as e:
            raise RuntimeError(f"Connection failed for {url}: {e}")
        except httpx.HTTPStatusError as e:
            raise RuntimeError(f"HTTP error {e.response.status_code} for {url}: {e}")
        except Exception as e:
            raise RuntimeError(f"Download failed for {url}: {e}")

    return dest_path


