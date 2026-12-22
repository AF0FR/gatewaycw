import os
import secrets

from fastapi import Header, HTTPException, Request

from app.routes import membership


def addresses(name):
    return {value.strip().lower() for value in os.getenv(name, "").split(",") if value.strip()}


def require_operator(request: Request, authorization: str = Header(default="")):
    admins = addresses("GCW_ADMIN_EMAILS")
    operators = addresses("GCW_OPERATOR_EMAILS")
    if admins or operators:
        token = request.cookies.get("gcw_session")
        if authorization != "Session" or not token:
            raise HTTPException(401, "Sign in with your operator email")
        with membership.get_connection() as conn:
            row = conn.execute("""
                select number,email from gcw_sessions join gcw_members using(number)
                where digest=%s and expires>now()
            """, (membership.digest(token),)).fetchone()
        if not row:
            raise HTTPException(401, "Sign in again")
        if row[1] not in admins | operators:
            raise HTTPException(403, "Operator access required")
        request.state.actor = row[0]
        return "admin" if row[1] in admins else "operator"

    # Existing installations can migrate by setting either email list.
    key = os.getenv("GCW_OPERATOR_KEY")
    if not key:
        raise HTTPException(503, "Operator access is not configured")
    if not secrets.compare_digest(authorization.encode(), f"Bearer {key}".encode()):
        raise HTTPException(401, "Invalid operator key")
    request.state.actor = "legacy"
    return "admin"


def require_admin(request: Request, authorization: str = Header(default="")):
    if require_operator(request, authorization) != "admin":
        raise HTTPException(403, "Administrator access required")
