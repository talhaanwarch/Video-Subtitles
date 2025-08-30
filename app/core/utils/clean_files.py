from pathlib import Path
import shutil
async def _cleanup_files( work_dir: Path) -> None:
    """Clean up temporary files"""
    try:
        if work_dir.exists():
            shutil.rmtree(work_dir)
            print(f"Cleaned up temporary files for {work_dir.name}")
    except Exception as e:
        print(f"Error cleaning up files: {e}")