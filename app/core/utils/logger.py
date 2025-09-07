import logging
import os
from typing import Optional

from rich.logging import RichHandler
from rich.traceback import install as install_rich_traceback


def _resolve_log_level(env_value: Optional[str]) -> int:
    level_name = (env_value or "INFO").upper()
    return getattr(logging, level_name, logging.INFO)


# Install rich traceback formatting for nicer exceptions
install_rich_traceback(show_locals=False)

# Configure a shared application logger with Rich coloring
logger = logging.getLogger("app")

if not logger.handlers:
    log_level = _resolve_log_level(os.environ.get("LOG_LEVEL"))
    logger.setLevel(log_level)

    rich_handler = RichHandler(rich_tracebacks=True, markup=True, show_time=True, show_path=False)
    formatter = logging.Formatter(
        fmt="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
        datefmt="%H:%M:%S",
    )
    rich_handler.setFormatter(formatter)

    # Ensure no duplicate handlers on reload
    logger.handlers = []
    logger.addHandler(rich_handler)
    logger.propagate = False

    # Optionally set root level so third-party libs respect our level
    root = logging.getLogger()
    if not root.handlers:
        root.setLevel(log_level)
        root.addHandler(rich_handler)
