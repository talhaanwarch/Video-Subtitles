import subprocess
import shlex
def _run_cmd( command: str) -> None:
    """Your existing command runner"""
    process = subprocess.run(
        shlex.split(command), 
        stdout=subprocess.PIPE, 
        stderr=subprocess.STDOUT
    )
    if process.returncode != 0:
        output = process.stdout.decode("utf-8", errors="ignore")
        print(f"Command failed: {command}")
        print(f"Output: {output}")
        raise RuntimeError(f"Command failed: {command}")