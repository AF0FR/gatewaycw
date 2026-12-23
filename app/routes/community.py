import time
import logging
import secrets
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

from app.db import get_connection
from app.operator_auth import require_admin, require_operator
from app.routes import membership

router = APIRouter(prefix="/gateway-cw/community", tags=["Community"])
operators = [Depends(require_operator)]
admins = [Depends(require_admin)]


SCHEMA = """
alter table gcw_members add column if not exists sync_practice boolean not null default false;
alter table gcw_members add column if not exists grid text;
alter table gcw_members add column if not exists ranked boolean not null default false;
alter table gcw_nets add column if not exists special boolean not null default false;
create table if not exists gcw_shifts (
    starts timestamptz primary key, callsign text not null
);
create table if not exists gcw_scores (
    number bigint primary key references gcw_members on delete cascade,
    attempts bigint not null default 0, total bigint not null default 0,
    best integer not null default 0, day date, score integer not null default 0
);
create table if not exists gcw_unsubscribe (
    token text primary key, email text unique references gateway_cw_interest on delete cascade
);
create table if not exists gcw_attendance (
    net bigint references gcw_nets on delete cascade,
    number bigint references gcw_members on delete cascade,
    primary key(net,number)
);
create table if not exists gcw_notices (
    id bigint generated always as identity primary key,
    title text not null, body text not null, posted timestamptz not null default now()
);
create table if not exists gcw_deliveries (
    notice bigint references gcw_notices on delete cascade,
    email text references gateway_cw_interest on delete cascade,
    attempts int not null default 0, due timestamptz not null default now(),
    primary key(notice,email)
);
"""


def initialize():
    with get_connection() as conn:
        conn.execute(SCHEMA)


def member_number(conn, request):
    token = request.cookies.get("gcw_session", "")
    row = conn.execute("select number from gcw_sessions where digest=%s and expires>now()",
                       (membership.digest(token),)).fetchone()
    if not row:
        raise HTTPException(401, "Request a new membership link")
    return row[0]


def profile(conn, number):
    name, call, joined, listed, grid, ranked, sync, subscribed = conn.execute("""
        select name,callsign,joined,listed,grid,ranked,sync_practice,exists(select 1 from gateway_cw_interest i where i.email=m.email)
        from gcw_members m where number=%s
    """, (number,)).fetchone()
    attendance = conn.execute("""
        select started,frequency,special from gcw_nets n join gcw_attendance a on n.id=a.net
        where a.number=%s and ended<=now() order by started desc
    """, (number,)).fetchall()
    return dict(number=f"{number:04d}", name=name, callsign=call, joined=joined, listed=listed, sync=sync,
                grid=grid or "", ranked=ranked, subscribed=subscribed,
                attendance=[dict(started=t, frequency=f, special=s) for t, f, s in attendance])


@router.get("/me")
def dashboard(request: Request, optional: bool = False):
    if optional and not request.cookies.get("gcw_session"):
        return None
    with get_connection() as conn:
        try:
            number = member_number(conn, request)
        except HTTPException as exc:
            if optional and exc.status_code == 401:
                return None
            raise
        return profile(conn, number)


class Preferences(BaseModel):
    listed: bool
    subscribed: bool
    grid: str = Field(default="", pattern=r"^([A-R]{2}[0-9]{2})?$")
    ranked: bool = False
    sync: bool | None = None


@router.put("/me")
def preferences(data: Preferences, request: Request):
    with get_connection() as conn:
        number = member_number(conn, request)
        email = conn.execute("update gcw_members set listed=%s, grid=%s, ranked=%s, sync_practice=coalesce(%s,sync_practice) where number=%s returning email",
                             (data.listed, data.grid or None if data.listed else None, data.listed and data.ranked, data.sync, number)).fetchone()[0]
        if data.subscribed:
            conn.execute("insert into gateway_cw_interest values (%s) on conflict do nothing", (email,))
        else:
            conn.execute("delete from gateway_cw_interest where email=%s", (email,))
        return profile(conn, number)


@router.delete("/me")
def logout(request: Request, response: Response):
    with get_connection() as conn:
        conn.execute("delete from gcw_sessions where digest=%s",
                     (membership.digest(request.cookies.get("gcw_session", "")),))
    response.delete_cookie("gcw_session", path="/api/gateway-cw")


@router.get("/directory")
def directory():
    with get_connection() as conn:
        rows = conn.execute("select number,name,callsign from gcw_members where listed order by number")
        return [dict(number=f"{n:04d}", name=name, callsign=call) for n, name, call in rows]


@router.get("/nets")
def history():
    with get_connection() as conn:
        rows = conn.execute("""
            select n.id,started,ended,frequency,message,special,count(a.number)
            from gcw_nets n left join gcw_attendance a on n.id=a.net
            where ended<=now() group by n.id order by started desc
        """)
        return [dict(id=i, started=s, ended=e, frequency=f, message=m, special=special, count=c)
                for i, s, e, f, m, special, c in rows]


class Attendance(BaseModel):
    member: str = Field(pattern=r"^[A-Za-z0-9]{1,16}$")
    present: bool


@router.put("/nets/{net}/attendance", dependencies=operators)
def record(net: int, data: Attendance):
    with get_connection() as conn:
        row = conn.execute("""
            select m.number from gcw_members m join gcw_nets n on n.id=%s
            where n.ended<=now() and (m.number=%s or m.callsign=%s)
        """, (net, int(data.member) if data.member.isdigit() else -1, data.member.upper())).fetchone()
        if not row:
            raise HTTPException(404, "Check the member and completed net")
        if data.present:
            conn.execute("insert into gcw_attendance values (%s,%s) on conflict do nothing", (net, row[0]))
        else:
            conn.execute("delete from gcw_attendance where net=%s and number=%s", (net, row[0]))
        return {"number": f"{row[0]:04d}"}


@router.get("/notices")
def notices():
    with get_connection() as conn:
        return [dict(id=i, title=t, body=b, posted=p) for i, t, b, p in conn.execute(
            "select id,title,body,posted from gcw_notices order by posted desc")]


class Notice(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=100, pattern=r"^[^\r\n]+$")
    body: str = Field(min_length=1, max_length=1500)
    email: bool = False


@router.post("/notices", dependencies=admins)
def publish(data: Notice, background: BackgroundTasks):
    with get_connection() as conn:
        notice = conn.execute("insert into gcw_notices(title,body) values (%s,%s) returning id",
                              (data.title, data.body)).fetchone()[0]
        queued = 0
        if data.email:
            queued = conn.execute("insert into gcw_deliveries(notice,email) select %s,email from gateway_cw_interest",
                                  (notice,)).rowcount
            background.add_task(flush_notices)
    return {"queued": queued}


@router.delete("/notices/{notice}", dependencies=admins)
def withdraw(notice: int):
    with get_connection() as conn:
        conn.execute("delete from gcw_notices where id=%s", (notice,))


@router.get("/outbox", dependencies=admins)
def outbox():
    with get_connection() as conn:
        pending, ready, failed = conn.execute("""
            select count(*) filter (where attempts<8),
                   count(*) filter (where attempts<8 and due<=now()),
                   count(*) filter (where attempts>=8)
            from gcw_deliveries
        """).fetchone()
        return dict(pending=pending, ready=ready, failed=failed)


@router.post("/outbox", dependencies=admins)
def send_batch():
    flush_notices()
    return outbox()


@router.post("/unsubscribe")
def unsubscribe(data: membership.Confirmation):
    with get_connection() as conn:
        conn.execute("""
            delete from gateway_cw_interest where email=(select email from gcw_unsubscribe where token=%s)
        """, (data.token,))


def flush_notices(seconds=45):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        with get_connection() as conn:
            row = conn.execute("""
                select notice,email,title,body from gcw_deliveries d join gcw_notices n on n.id=d.notice
                where due<=now() and attempts<8 order by due limit 1 for update of d skip locked
            """).fetchone()
            if not row:
                return
            notice, email, title, body = row
            token = conn.execute("""
                insert into gcw_unsubscribe(email,token) values (%s,%s)
                on conflict(email) do update set email=excluded.email returning token
            """, (email, secrets.token_urlsafe(32))).fetchone()[0]
            try:
                membership.send(email, "Gateway CW · " + title,
                                f"{body}\n\nUnsubscribe from announcements\n{membership.SITE}/members#unsubscribe={token}")
            except (OSError, ValueError, membership.EmailConfigurationError):
                logging.getLogger("uvicorn.error").warning("Deferred Gateway CW announcement %s", notice)
                conn.execute("""update gcw_deliveries set attempts=attempts+1,due=now()+interval '15 minutes'
                                where notice=%s and email=%s""", (notice, email))
            else:
                conn.execute("delete from gcw_deliveries where notice=%s and email=%s", (notice, email))

def scores(conn, number):
    row = conn.execute("""
        select attempts,total,best,day,score from gcw_scores where number=%s
    """, (number,)).fetchone() or (0, 0, 0, None, 0)
    return dict(zip(("attempts","total","best","day","score"),row))


@router.get("/practice")
def practice(request: Request):
    if not request.cookies.get("gcw_session"):
        return None
    with get_connection() as conn:
        number = member_number(conn, request)
        if conn.execute("select sync_practice from gcw_members where number=%s", (number,)).fetchone()[0]:
            return dict(number=number, progress=scores(conn,number))


class Attempt(BaseModel):
    number: int
    score: int = Field(ge=0,le=100)
    daily: bool


@router.post("/practice")
def record_score(request: Request, data: Attempt):
    with get_connection() as conn:
        number = member_number(conn, request)
        if data.number != number or not conn.execute("""
            select 1 from gcw_members where number=%s and sync_practice for update
        """, (number,)).fetchone():
            raise HTTPException(403, "Practice sync disabled or account changed")
        conn.execute("insert into gcw_scores(number) values (%s) on conflict do nothing", (number,))
        conn.execute("""
            update gcw_scores set attempts=attempts+1,total=total+%s,best=greatest(best,%s),
              day=case when %s then (now() at time zone 'UTC')::date else day end,
              score=case when %s then %s else score end
            where number=%s and (not %s or day is distinct from (now() at time zone 'UTC')::date)
        """,(data.score,data.score,data.daily,data.daily,data.score,number,data.daily))
        return scores(conn,number)


@router.get("/stats")
def stats():
    with get_connection() as conn:
        members, nets = conn.execute("""
            select (select count(*) from gcw_members), (select count(*) from gcw_nets where ended<=now())
        """).fetchone()
        return {"members":members, "nets":nets}


@router.get("/participation")
def participation():
    with get_connection() as conn:
        grids = conn.execute("""
            select grid,count(*) from gcw_members where listed and grid is not null
            group by grid order by grid
        """)
        leaders = conn.execute("""
            select m.number,m.callsign,count(*),rank() over(order by count(*) desc)
            from gcw_members m join gcw_attendance a using(number)
            join gcw_nets n on n.id=a.net
            where m.listed and m.ranked and n.ended<=now()
            group by m.number,m.callsign order by count(*) desc,m.number
        """)
        return dict(grids=[dict(grid=g, count=c) for g,c in grids],
                    leaders=[dict(number=f"{n:04d}", call=k, total=t, rank=r) for n,k,t,r in leaders])


class Roster(BaseModel):
    calls: list[str] = Field(min_length=1, max_length=500)
    commit: bool = False


@router.post("/nets/{net}/roster", dependencies=operators)
def roster(net: int, data: Roster):
    calls = sorted({c.strip().upper() for c in data.calls})
    if any(not c.isascii() or not c.isalnum() or len(c)>16 for c in calls):
        raise HTTPException(422, "Use plain call signs")
    with get_connection() as conn:
        if not conn.execute("select id from gcw_nets where id=%s and ended<=now()", (net,)).fetchone():
            raise HTTPException(404, "Select a completed net")
        rows = conn.execute("""
            select m.callsign,m.number,a.net from gcw_members m
            left join gcw_attendance a on a.number=m.number and a.net=%s
            where m.callsign=any(%s) order by m.callsign
        """, (net, calls)).fetchall()
        added = 0
        if data.commit:
            added = conn.execute("""
                insert into gcw_attendance(net,number)
                select %s,unnest(%s::bigint[]) on conflict do nothing
            """, (net,[n for _,n,_ in rows])).rowcount
        return dict(added=added, pending=[k for k,_,a in rows if a is None],
                    existing=[k for k,_,a in rows if a is not None],
                    unknown=sorted(set(calls)-{k for k,_,_ in rows}))


@router.put("/nets/{net}/special", dependencies=operators)
def mark_special(net: int, special: bool):
    with get_connection() as conn:
        if not conn.execute("update gcw_nets set special=%s where id=%s and ended<=now()", (special,net)).rowcount:
            raise HTTPException(404, "Select a completed net")
        return dict(special=special)


class Shift(BaseModel):
    starts: AwareDatetime
    callsign: str = Field(pattern=r"^[A-Za-z0-9]{1,16}$")


@router.get("/shifts")
def shifts():
    with get_connection() as conn:
        rows = conn.execute("select starts,callsign from gcw_shifts where starts+interval '1 hour'>now() order by starts")
        return [dict(starts=t,callsign=k) for t,k in rows]


@router.post("/shifts", dependencies=operators)
def assign(data: Shift):
    with get_connection() as conn:
        if not conn.execute("""
            insert into gcw_shifts(starts,callsign)
            select %s::timestamptz,%s where %s::timestamptz>now()
            and date_trunc('hour',%s::timestamptz at time zone 'UTC')=%s::timestamptz at time zone 'UTC'
            on conflict do nothing
        """, (data.starts,data.callsign.upper(),data.starts,data.starts,data.starts)).rowcount:
            raise HTTPException(409, "Choose an available future UTC hour")
        return {"assigned": True}


@router.delete("/shifts", dependencies=operators)
def cancel(starts: AwareDatetime, callsign: str):
    with get_connection() as conn:
        if not conn.execute("delete from gcw_shifts where starts=%s and callsign=%s", (starts,callsign)).rowcount:
            raise HTTPException(404, "Shift changed")
        return {"cancelled": True}
