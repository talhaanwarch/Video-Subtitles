from pathlib import Path
import shutil
from core.utils.logger import logger

async def cleanup_files( work_dir: Path) -> None:
    """Clean up temporary files"""
    try:
        # Debug logging to understand the logger object
        logger.info(f"DEBUG: Logger type: {type(logger)}")
        logger.info(f"DEBUG: Logger dir: {dir(logger)}")
        logger.info(f"DEBUG: Has error method: {hasattr(logger, 'error')}")

        if work_dir.exists():
            shutil.rmtree(work_dir)
            logger.debug(f" files for {work_dir.name}")
    except Exception as e:
        # Handle the case where logger.error might not exist
        if hasattr(logger, 'error'):
            logger.error(f"Error cleaning up files: {e}")
        else:
            # Fallback to print if logger.error is not available
            print(f"ERROR: Error cleaning up files: {e}")
            print(f"ERROR: Logger object: {logger}")
            print(f"ERROR: Logger type: {type(logger)}")