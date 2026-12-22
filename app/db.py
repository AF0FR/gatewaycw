import psycopg
from fastapi import HTTPException

from app.config import DATABASE_URL


def get_connection():
    if not DATABASE_URL:
        raise HTTPException(503, "Database not configured")
    return psycopg.connect(DATABASE_URL, prepare_threshold=None, connect_timeout=10)
