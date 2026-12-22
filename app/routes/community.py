from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field

from app.db import get_connection
from app.operator_auth import require_operator
from app.routes import membership

router = APIRouter(prefix="/gateway-cw/community", tags=["Community"])
operators = [Depends(require_operator)]


def initialize():
    with get_connection() as conn:
        conn.execute("""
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
            )
        """)


def member_number(conn, request):
    token = request.cookies.get("gcw_session", "")
    row = conn.execute("select number from gcw_sessions where digest=%s and expires>now()",
                       (membership.digest(token),)).fetchone()
    if not row:
        raise HTTPException(401, "Request a new membership link")
    return row[0]


def profile(conn, number):
    name, call, joined, listed, subscribed = conn.execute("""
        select name,callsign,joined,listed,exists(select 1 from gateway_cw_interest i where i.email=m.email)
        from gcw_members m where number=%s
    """, (number,)).fetchone()
    attendance = conn.execute("""
        select started,frequency from gcw_nets n join gcw_attendance a on n.id=a.net
        where a.number=%s and ended<=now() order by started desc
    """, (number,)).fetchall()
    return dict(number=f"{number:04d}", name=name, callsign=call, joined=joined, listed=listed,
                subscribed=subscribed, attendance=[dict(started=t, frequency=f) for t, f in attendance])


@router.get("/me")
def dashboard(request: Request):
    with get_connection() as conn:
        return profile(conn, member_number(conn, request))


class Preferences(BaseModel):
    listed: bool
    subscribed: bool


@router.put("/me")
def preferences(data: Preferences, request: Request):
    with get_connection() as conn:
        number = member_number(conn, request)
        email = conn.execute("update gcw_members set listed=%s where number=%s returning email",
                             (data.listed, number)).fetchone()[0]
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
            select n.id,started,ended,frequency,message,count(a.number)
            from gcw_nets n left join gcw_attendance a on n.id=a.net
            where ended<=now() group by n.id order by started desc
        """)
        return [dict(id=i, started=s, ended=e, frequency=f, message=m, count=c)
                for i, s, e, f, m, c in rows]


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


@router.post("/notices", dependencies=operators)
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


@router.delete("/notices/{notice}", dependencies=operators)
def withdraw(notice: int):
    with get_connection() as conn:
        conn.execute("delete from gcw_notices where id=%s", (notice,))


@router.get("/outbox", dependencies=operators)
def outbox():
    with get_connection() as conn:
        pending, ready, failed = conn.execute("""
            select count(*) filter (where attempts<8),
                   count(*) filter (where attempts<8 and due<=now()),
                   count(*) filter (where attempts>=8)
            from gcw_deliveries
        """).fetchone()
        return dict(pending=pending, ready=ready, failed=failed)


@router.post("/outbox", dependencies=operators)
def send_batch():
    flush_notices()
    return outbox()


def flush_notices():
    for _ in range(10):
        with get_connection() as conn:
            row = conn.execute("""
                select notice,email,title,body from gcw_deliveries d join gcw_notices n on n.id=d.notice
                where due<=now() and attempts<8 order by due limit 1 for update of d skip locked
            """).fetchone()
            if not row:
                return
            notice, email, title, body = row
            try:
                membership.send(email, "Gateway CW · " + title,
                                f"{body}\n\nManage your subscription at {membership.SITE}/members")
            except (OSError, ValueError, membership.EmailConfigurationError):
                conn.execute("""update gcw_deliveries set attempts=attempts+1,due=now()+interval '15 minutes'
                                where notice=%s and email=%s""", (notice, email))
            else:
                conn.execute("delete from gcw_deliveries where notice=%s and email=%s", (notice, email))
