"""Public Gateway CW net status. Contact logging stays in NetLogger."""
from datetime import datetime

from fastapi import Depends, APIRouter, HTTPException, Response
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, FutureDatetime, field_validator
from typing import Annotated

from app.operator_auth import require_operator
from app.db import get_connection

router = APIRouter(prefix="/gateway-cw/activity", tags=["Gateway CW"])


def initialize():
    with get_connection() as conn:
        conn.execute("""
            create table if not exists gcw_activity (
                singleton boolean primary key default true check (singleton),
                activity text,
                expires timestamptz,
                message text not null default ''
            );
            alter table gcw_activity add column if not exists frequency text;
            alter table gcw_activity add column if not exists starts_at timestamptz;
            create table if not exists gcw_nets (
                id bigint generated always as identity primary key,
                frequency text not null, message text not null,
                started timestamptz not null, ended timestamptz not null
            );
            alter table gcw_activity add column if not exists net_id bigint references gcw_nets;
            insert into gcw_activity (singleton) values (true) on conflict do nothing
        """)


class StartNet(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    frequency: str = Field(pattern=r"^[0-9]{1,5}(\.[0-9]{1,6})?$")
    message: str = Field(default="", max_length=300)
    starts_at: Annotated[AwareDatetime, FutureDatetime] | None = None

    @field_validator("frequency")
    @classmethod
    def positive(cls, value):
        if float(value) <= 0:
            raise ValueError("Enter a positive frequency in MHz")
        return value


class EndNet(BaseModel):
    model_config = ConfigDict(extra="forbid")
    session: datetime


def current(conn):
    row = conn.execute("""
        select frequency, message, expires, case when starts_at > now() then starts_at end
        from gcw_activity
        where expires > now() and frequency is not null
    """).fetchone()
    frequency, message, session, pending = row or (None, "", None, None)
    status = {"frequency": frequency, "message": message, "session": session}
    if pending:
        status.update(starts_at=pending, message="")
    return status


@router.get("")
def read_activity(response: Response):
    response.headers["Cache-Control"] = "no-store"
    with get_connection() as conn:
        return current(conn)


@router.post("/authorize", dependencies=[Depends(require_operator)], status_code=204)
def authorize():
    pass


@router.put("", dependencies=[Depends(require_operator)])
def publish(update: StartNet | EndNet):
    with get_connection() as conn:
        if isinstance(update, StartNet):
            net_id = conn.execute("""
                insert into gcw_nets(frequency,message,started,ended)
                values (%s,%s,coalesce(%s,now()),coalesce(%s,now()) + interval '2 hours')
                returning id
            """, (update.frequency, update.message, update.starts_at, update.starts_at)).fetchone()[0]
            result = conn.execute("""
                update gcw_activity set net_id=%s, frequency=%s, message=%s, activity=null,
                    starts_at=%s, expires=coalesce(%s, now()) + interval '2 hours'
                where frequency is null or expires is null or expires <= now()
            """, (net_id, update.frequency, update.message, update.starts_at, update.starts_at))
        else:
            # The public expiry timestamp identifies the session the visitor saw.
            result = conn.execute("""
                update gcw_activity set frequency=null, message='', starts_at=null, expires=null, activity=null
                where expires=%s and expires>now() returning net_id
            """, (update.session,))
            if result.rowcount:
                net_id = result.fetchone()[0]
                conn.execute("update gcw_activity set net_id=null")
                conn.execute("delete from gcw_nets where id=%s and started>now()", (net_id,))
                conn.execute("update gcw_nets set ended=now() where id=%s", (net_id,))
        if not result.rowcount:
            raise HTTPException(409, "Net status has changed")
        return current(conn)
