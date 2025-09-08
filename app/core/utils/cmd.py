import subprocess
import shlex
from core.utils.logger import logger
def _run_cmd( command: str) -> None:
    """Your existing command runner"""
    process = subprocess.run(
        shlex.split(command), 
        stdout=subprocess.PIPE, 
        stderr=subprocess.STDOUT
    )
    if process.returncode != 0:
        output = process.stdout.decode("utf-8", errors="ignore")
        logger.error(f"Command failed: {command}")
        logger.error(f"Output: {output}")
        raise RuntimeError(f"Command failed: {command}")