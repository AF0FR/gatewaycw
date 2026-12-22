import os
import secrets

from fastapi import Header, HTTPException


def require_operator(authorization: str = Header(default="")):
    key = os.getenv("GCW_OPERATOR_KEY")
    if not key:
        raise HTTPException(503, "Operator access is not configured")
    if not secrets.compare_digest(authorization.encode(), f"Bearer {key}".encode()):
        raise HTTPException(401, "Invalid operator key")
