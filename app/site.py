"""Choose an origin from deployment settings, never from an incoming Host header."""
import os
from urllib.parse import urlsplit


def site_url():
    configured = os.getenv("GCW_SITE_URL", "").strip().rstrip("/")
    environment = os.getenv("VERCEL_ENV")
    if environment not in {"production", "preview"}:
        return configured or "http://localhost:4200"
    variable = "VERCEL_PROJECT_PRODUCTION_URL" if environment == "production" else "VERCEL_URL"
    host = os.getenv(variable)
    url = configured or (f"https://{host}" if host else "")
    parts = urlsplit(url)
    if (parts.scheme != "https" or not parts.hostname or parts.username is not None
            or parts.path or parts.query or parts.fragment):
        return ""
    return url
