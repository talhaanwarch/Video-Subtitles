import sentry_sdk
from dotenv import load_dotenv
import os
load_dotenv()

dsn = os.getenv("SENTRY_DSN")
if os.getenv("PYTHON_ENV") == "production" and dsn:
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
elif os.getenv("PYTHON_ENV") == "production":
    print("Warning: SENTRY_DSN not provided, Sentry error monitoring is disabled in production")

