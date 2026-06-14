"""Test configuration for end-to-end tests."""

import os
from dotenv import load_dotenv

# Load environment variables from .env file if it exists
load_dotenv()

# API Base URLs
NODE_API_BASE_URL = os.getenv("NODE_API_BASE_URL", "https://api.autovidify.com")

# Test User Credentials
TEST_USER_EMAIL = os.getenv("TEST_USER_EMAIL", "t1o56xudz2@osxofulk.com")
TEST_USER_PASSWORD = os.getenv("TEST_USER_PASSWORD", "t1o56xudz2@")
TEST_USER_NAME = os.getenv("TEST_USER_NAME", "tester")

# Test Video Configuration
TEST_VIDEO_PATH = os.getenv("TEST_VIDEO_PATH")
TEST_VIDEO_TITLE = "E2E Test Video"
TEST_VIDEO_CONFIG = {
    "audio": {
        "separation": {
            "enabled": False
        }
    },
    "asr": {
        "backend": "groq_whisper"
    },
    "subtitles": {
        "mode": "burn"
    },
    "llm": {
        "enhancer": {
            "enabled": True
        },
        "translator": {
            "enabled": True,
            "target_language": "urdu"
        }
    }
}

# Link-import test configuration
TEST_IMPORT_URL = os.getenv("TEST_IMPORT_URL")  # a public link Cobalt can download, e.g. a short YouTube clip
TEST_IMPORT_TITLE = "E2E Link Import Video"
TEST_IMPORT_QUALITY = "720"

# Test timeouts (in seconds)
UPLOAD_TIMEOUT = 60
PROCESSING_TIMEOUT = 300  # 5 minutes for video processing
STATUS_CHECK_INTERVAL = 5  # Check status every 5 seconds