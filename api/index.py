import os
import secrets

from fastapi import FastAPI, Header, HTTPException, Response

from app.routes import gcw_log, membership

app = FastAPI(title="Gateway CW", docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(gcw_log.router, prefix="/api")
app.include_router(membership.router, prefix="/api")


@app.get("/api/mail")
def retry_mail(authorization: str = Header(default="")):
    secret = os.getenv("CRON_SECRET")
    if not secret or not secrets.compare_digest(authorization.encode(), f"Bearer {secret}".encode()):
        raise HTTPException(401)
    membership.flush_mail()
    return Response(status_code=204, headers={"Cache-Control": "no-store"})
