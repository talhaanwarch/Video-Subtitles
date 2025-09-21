from pathlib import Path
import shutil
from core.utils.logger import logger

async def cleanup_files( work_dir: Path) -> None:
    """Clean up temporary files"""
    try:
        if work_dir.exists():
            shutil.rmtree(work_dir)
            logger.debug(f"Cleaned up temporary files for {work_dir.name}")
    except Exception as e:
        logger.error(f"Error cleaning up files: {e}")