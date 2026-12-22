import logging
import os
import secrets

from fastapi import FastAPI, Header, HTTPException, Response
from psycopg import Error as DatabaseError

from app.routes import community, gcw_log, membership, research

app = FastAPI(title="Gateway CW", docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(gcw_log.router, prefix="/api")
app.include_router(membership.router, prefix="/api")
app.include_router(community.router, prefix="/api")
app.include_router(research.router, prefix="/api")


@app.middleware("http")
async def private_responses(request, call_next):
    response = await call_next(request)
    if hasattr(request.state, "actor"):
        logging.getLogger("uvicorn.error").info("GCW operator=%s action=%s path=%s status=%s",
                                               request.state.actor, request.method, request.url.path, response.status_code)
    response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/api/mail")
def retry_mail(authorization: str = Header(default="")):
    secret = os.getenv("CRON_SECRET")
    if not secret or not secrets.compare_digest(authorization.encode(), f"Bearer {secret}".encode()):
        raise HTTPException(401)
    membership.flush_mail(seconds=30)
    community.flush_notices()
    return Response(status_code=204, headers={"Cache-Control": "no-store"})


@app.get("/api/health")
def health():
    from app.db import get_connection
    try:
        with get_connection() as conn:
            conn.execute("""
                select a.weekly, a.monthly, m.sync_practice, l.reviewed, n.started, s.attempts
                from gcw_activity a, gcw_members m, gcw_leads l, gcw_nets n, gcw_scores s,
                     gcw_sessions, gcw_requests, gcw_request_limits, gcw_mail, gcw_unsubscribe,
                     gateway_cw_interest, gcw_attendance, gcw_notices, gcw_deliveries
                where false
            """)
            if not conn.execute("select 1 from gcw_activity where singleton").fetchone():
                raise HTTPException(503, "Database not initialized")
    except DatabaseError as exc:
        raise HTTPException(503, "Database unavailable") from exc
    return {"status": "ok"}
