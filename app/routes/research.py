"""Private historical submissions. Only administrators can review source files."""
import base64
import binascii

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field

from app.db import get_connection
from app.operator_auth import require_admin
from app.routes.community import member_number

router = APIRouter(prefix="/gateway-cw/research", tags=["Research"])
admins = [Depends(require_admin)]
formats = {b"\xff\xd8\xff": "jpg", b"\x89PNG\r\n\x1a\n": "png", b"%PDF-": "pdf"}


def initialize():
    with get_connection() as conn:
        conn.execute("""
            create table if not exists gcw_leads (
                id bigint generated always as identity primary key,
                member bigint not null references gcw_members on delete cascade,
                submitted timestamptz not null default now(),
                context text not null, source text not null, permission text not null,
                attachment bytea, extension text, reviewed boolean not null default false
            )
        """)


class Lead(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    context: str = Field(min_length=5, max_length=2000)
    source: str = Field(min_length=2, max_length=300)
    permission: str = Field(min_length=2, max_length=300)
    attachment: str = Field(default="", max_length=2796204)


@router.post("", status_code=201)
def submit(data: Lead, request: Request):
    with get_connection() as conn:
        number = member_number(conn, request)
        conn.execute("select number from gcw_members where number=%s for update", (number,))
        count = conn.execute("""
            select count(*) from gcw_leads where member=%s and submitted>now()-interval '1 day'
        """, (number,)).fetchone()[0]
        if count >= 5:
            raise HTTPException(429, "Five submissions per day")
        raw = extension = None
        if data.attachment:
            try:
                raw = base64.b64decode(data.attachment, validate=True)
            except (binascii.Error, ValueError) as exc:
                raise HTTPException(422, "Invalid attachment") from exc
            extension = next((ext for prefix, ext in formats.items() if raw.startswith(prefix)), None)
            if not extension or len(raw) > 2 * 1024 * 1024:
                raise HTTPException(422, "Attach a JPEG, PNG or PDF up to 2 MiB")
        row = conn.execute("""
            insert into gcw_leads(member,context,source,permission,attachment,extension)
            values (%s,%s,%s,%s,%s,%s) returning id
        """, (number,data.context,data.source,data.permission,raw,extension)).fetchone()
        return {"id":row[0]}


@router.get("", dependencies=admins)
def inbox(reviewed: bool = False):
    with get_connection() as conn:
        rows = conn.execute("""
            select id, submitted, context, source, permission, extension, email
            from gcw_leads join gcw_members on member=number
            where reviewed=%s order by submitted desc
        """, (reviewed,))
        return [dict(zip(("id","submitted","context","source","permission","extension","email"),row))
                for row in rows]


@router.get("/{lead}/attachment", dependencies=admins)
def download(lead:int):
    with get_connection() as conn:
        row = conn.execute("select attachment,extension from gcw_leads where id=%s", (lead,)).fetchone()
        if not row or not row[0]:
            raise HTTPException(404)
        return Response(bytes(row[0]), media_type="application/octet-stream",
                        headers={"Content-Disposition":f'attachment; filename="lead-{lead}.{row[1]}"',
                                 "X-Content-Type-Options":"nosniff"})


@router.put("/{lead}", dependencies=admins)
def review(lead:int, reviewed:bool):
    with get_connection() as conn:
        if not conn.execute("update gcw_leads set reviewed=%s where id=%s",(reviewed,lead)).rowcount:
            raise HTTPException(404)
