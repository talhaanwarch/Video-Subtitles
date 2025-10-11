import sentry_sdk
from dotenv import load_dotenv
import os
load_dotenv()

def sentry_init():
    dsn = os.getenv("SENTRY_DSN")
    python_env = os.getenv("PYTHON_ENV", "development")

    # Initialize Sentry if DSN is provided and we're in production or staging
    # This allows error monitoring in multiple environments
    if dsn and python_env in ["production", "staging"]:
        """
        Initialize Sentry for error monitoring in production.
        
        Note: PII (Personally Identifiable Information) collection is enabled to help with debugging.
        This includes IP addresses and user agent data. Ensure compliance with your privacy policy.
        """
        sentry_sdk.init(
            dsn=dsn,
            send_default_pii=True,
            environment=os.getenv("PYTHON_ENV"),
        )

