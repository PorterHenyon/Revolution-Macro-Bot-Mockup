"""Staff dashboard: a small password-protected web UI over the bot's real ticket data.

Runs inside the bot process (so it sees the same database and can act on Discord).
No JavaScript is used, and a strict Content-Security-Policy forbids scripts entirely.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import hmac
import html
import logging
import secrets
import time

import discord
from aiohttp import web

log = logging.getLogger("rmhelper.dashboard")

COOKIE = "rm_session"
SESSION_SECONDS = 8 * 3600
MAX_FAILS, FAIL_WINDOW = 5, 600

CSS = """
:root{--bg:#313338;--side:#2b2d31;--dark:#1e1f22;--text:#dbdee1;--mut:#949ba4;--acc:#5865f2;--green:#23a559;--red:#da373c;--yel:#f0b232}
*{box-sizing:border-box}body{margin:0;background:var(--dark);color:var(--text);font:15px/1.45 system-ui,Segoe UI,sans-serif}
a{color:#8ea1ff;text-decoration:none}a:hover{text-decoration:underline}
header{background:var(--side);padding:12px 20px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
header b{font-size:16px}main{max-width:1100px;margin:0 auto;padding:20px 16px 60px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:20px}
.card{background:var(--side);border-radius:8px;padding:14px}.card .n{font-size:26px;font-weight:700}.card .l{color:var(--mut);font-size:13px}
form.inline{display:inline}form.filters{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}
input,select{background:var(--dark);border:1px solid #3f4147;color:var(--text);border-radius:6px;padding:8px 10px;font:inherit}
button,.btn{background:var(--acc);color:#fff;border:0;border-radius:6px;padding:8px 14px;font:inherit;cursor:pointer;display:inline-block}
button.green{background:var(--green)}button.red{background:var(--red)}button.grey{background:#4e5058}
table{width:100%;border-collapse:collapse;background:var(--side);border-radius:8px;overflow:hidden}
th,td{padding:10px 12px;text-align:left;border-bottom:1px solid #3a3c42;font-size:14px;vertical-align:top}th{color:var(--mut);font-weight:600}
.badge{display:inline-block;padding:1px 8px;border-radius:10px;font-size:12px;font-weight:600;background:#4e5058}
.b-open{background:var(--yel);color:#000}.b-closed{background:var(--acc)}.b-fixed{background:var(--green)}
.panel{background:var(--side);border-radius:8px;padding:16px;margin-bottom:16px}.panel h3{margin:0 0 10px}
.field{display:grid;grid-template-columns:150px 1fr;gap:6px;padding:3px 0}.field b{color:var(--mut);font-weight:600}
.msg{padding:8px 0;border-bottom:1px solid #3a3c42}.msg .who{font-weight:600}.msg .t{color:var(--mut);font-size:12px;margin-left:6px}
.staff{background:var(--green);color:#fff;font-size:10px;padding:1px 5px;border-radius:3px;margin-left:6px}
.body{white-space:pre-wrap;word-break:break-word}pre{background:var(--dark);padding:10px;border-radius:6px;overflow:auto;max-height:360px}
.mut{color:var(--mut)}.warn{background:#3b2a2a;border:1px solid var(--red);border-radius:8px;padding:14px;margin-bottom:16px}
.login{max-width:340px;margin:12vh auto;background:var(--side);padding:24px;border-radius:10px}.login input{width:100%;margin:8px 0 12px}
"""

REPORT_COLOURS = {"Fixed": discord.Colour.green(), "Needs info": discord.Colour.gold()}


# ---------------------------------------------------------------- helpers
def e(value) -> str:
    return html.escape("" if value is None else str(value), quote=True)


def fmt_ts(ts) -> str:
    return dt.datetime.fromtimestamp(ts, dt.timezone.utc).strftime("%Y-%m-%d %H:%M UTC") if ts else "-"


def page(title: str, body: str, csrf: str | None = None, status: int = 200) -> web.Response:
    nav = ""
    if csrf:
        nav = (f'<form class="inline" method="post" action="/logout"><input type="hidden" name="csrf" value="{e(csrf)}">'
               f'<button class="grey">Log out</button></form>')
    doc = (f"<!doctype html><html lang='en'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'>"
           f"<title>{e(title)}</title><style>{CSS}</style></head><body>"
           f"<header><b><a href='/'>Revolution Macro Helper · Staff dashboard</a></b>{nav}</header><main>{body}</main></body></html>")
    return web.Response(text=doc, content_type="text/html", status=status)


def summary_of(store, ticket) -> dict:
    return store.dec(ticket["summary"]) if ticket["summary"] else {}


def days_left(settings, ticket) -> int:
    base = ticket["closed_at"] or ticket["created_at"]
    return max(0, int(settings.retention_days - (time.time() - base) / 86400))


# ---------------------------------------------------------------- auth
def _secret(settings) -> bytes:
    return hashlib.sha256((settings.encryption_key + ":dashboard").encode()).digest()


def _sign(secret: bytes, payload: str) -> str:
    return hmac.new(secret, payload.encode(), hashlib.sha256).hexdigest()


def make_cookie(settings) -> tuple[str, str]:
    exp, csrf = int(time.time()) + SESSION_SECONDS, secrets.token_hex(16)
    payload = f"{exp}.{csrf}"
    return f"{payload}.{_sign(_secret(settings), payload)}", csrf


def read_session(request: web.Request) -> str | None:
    raw = request.cookies.get(COOKIE, "")
    parts = raw.split(".")
    if len(parts) != 3 or not parts[0].isdigit():
        return None
    exp, csrf, sig = parts
    if int(exp) < time.time():
        return None
    if not hmac.compare_digest(sig, _sign(_secret(request.app["settings"]), f"{exp}.{csrf}")):
        return None
    return csrf


def authed(handler):
    async def wrapper(request: web.Request):
        csrf = read_session(request)
        if not csrf:
            raise web.HTTPFound("/login")
        request["csrf"] = csrf
        if request.method == "POST":
            data = await request.post()
            if not hmac.compare_digest(str(data.get("csrf", "")), csrf):
                return page("Forbidden", "<div class='warn'>Invalid form token. Reload the page and try again.</div>", csrf, 403)
            request["form"] = data
        return await handler(request)
    return wrapper


@web.middleware
async def security_headers(request: web.Request, handler):
    def apply(resp):
        resp.headers["Content-Security-Policy"] = (
            "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'")
        resp.headers["Cache-Control"] = "no-store"
        resp.headers["X-Content-Type-Options"] = "nosniff"
        resp.headers["Referrer-Policy"] = "no-referrer"
    try:
        resp = await handler(request)
    except web.HTTPException as exc:
        apply(exc)
        raise
    apply(resp)
    return resp


async def login_get(request: web.Request):
    return page("Staff login", "<form class='login' method='post' action='/login'><h2>Staff login</h2>"
                "<label>Password<input type='password' name='password' autofocus autocomplete='current-password'></label>"
                "<button>Log in</button></form>")


async def login_post(request: web.Request):
    app = request.app
    ip, now = request.remote or "?", time.time()
    fails = [t for t in app["fails"].get(ip, []) if t > now - FAIL_WINDOW]
    app["fails"][ip] = fails
    if len(fails) >= MAX_FAILS:
        return page("Too many attempts", "<div class='login'>Too many failed attempts. Try again in a few minutes.</div>", status=429)
    data = await request.post()
    given = hashlib.sha256(str(data.get("password", "")).encode()).digest()
    want = hashlib.sha256(app["settings"].dashboard_password.encode()).digest()
    if not hmac.compare_digest(given, want):
        fails.append(now)
        log.warning("dashboard login failed from %s", ip)
        return page("Staff login", "<form class='login' method='post' action='/login'><h2>Staff login</h2>"
                    "<div class='mut'>Wrong password.</div><label>Password<input type='password' name='password' autofocus></label>"
                    "<button>Log in</button></form>", status=401)
    cookie, _ = make_cookie(app["settings"])
    resp = web.HTTPFound("/")
    resp.set_cookie(COOKIE, cookie, httponly=True, samesite="Strict", secure=app["settings"].dashboard_secure,
                    max_age=SESSION_SECONDS, path="/")
    log.info("dashboard login from %s", ip)
    raise resp


@authed
async def logout(request: web.Request):
    resp = web.HTTPFound("/login")
    resp.del_cookie(COOKIE, path="/")
    raise resp


# ---------------------------------------------------------------- pages
@authed
async def index(request: web.Request):
    store, settings = request.app["store"], request.app["settings"]
    status = request.query.get("status", "all")
    bug = request.query.get("bug", "all")
    q = request.query.get("q", "").strip().lower()
    tickets = store.list_tickets()
    cards = {
        "Open tickets": sum(1 for t in tickets if t["status"] == "open"),
        "Closed": sum(1 for t in tickets if t["status"] == "closed"),
        "Fixed": sum(1 for t in tickets if t["bug_status"] == "Fixed"),
        "Needs info": sum(1 for t in tickets if t["bug_status"] == "Needs info"),
        f"Expiring in 7 days": sum(1 for t in tickets if days_left(settings, t) <= 7),
    }
    rows = []
    for t in tickets:
        s = summary_of(store, t)
        if status in ("open", "closed") and t["status"] != status:
            continue
        if bug != "all" and (t["bug_status"] or "") != bug:
            continue
        hay = f"{t['id']} {s.get('title', '')} {s.get('version', '')} {t['issue_key'] or ''}".lower()
        if q and q not in hay:
            continue
        badge = "b-open" if t["status"] == "open" else "b-closed"
        bug_badge = f"<span class='badge {'b-fixed' if t['bug_status'] == 'Fixed' else ''}'>{e(t['bug_status'])}</span>" if t["bug_status"] else "<span class='mut'>-</span>"
        rows.append(
            f"<tr><td><a href='/ticket/{t['id']}'>#{t['id']:04d}</a></td><td><span class='badge {badge}'>{e(t['status'])}</span></td>"
            f"<td>{bug_badge}</td><td>{e(s.get('title') or '(not summarized yet)')}</td><td>{e(s.get('version') or '-')}</td>"
            f"<td>{e(fmt_ts(t['created_at']))}</td><td>{days_left(settings, t)}d</td></tr>")
    cards_html = "".join(f"<div class='card'><div class='n'>{n}</div><div class='l'>{e(l)}</div></div>" for l, n in cards.items())
    opts = lambda cur, items: "".join(f"<option value='{e(v)}'{' selected' if v == cur else ''}>{e(l)}</option>" for v, l in items)
    filters = (f"<form class='filters' method='get'><input name='q' placeholder='Search title, version, ticket #' value='{e(request.query.get('q', ''))}'>"
               f"<select name='status'>{opts(status, [('all', 'All statuses'), ('open', 'Open'), ('closed', 'Closed')])}</select>"
               f"<select name='bug'>{opts(bug, [('all', 'Any bug status'), ('Reproduced by staff', 'Reproduced'), ('Needs more info', 'Needs more info'), ('Fixed', 'Fixed'), ('Needs info', 'Needs info (dev)'), ('Not a bug', 'Not a bug'), ('Resolved with user', 'Resolved')])}</select>"
               f"<button>Filter</button></form>")
    table = ("<table><tr><th>Ticket</th><th>Status</th><th>Bug status</th><th>Title</th><th>Version</th><th>Created</th><th>Expires</th></tr>"
             + ("".join(rows) or "<tr><td colspan='7' class='mut'>No tickets match.</td></tr>") + "</table>")
    return page("Tickets", f"<div class='cards'>{cards_html}</div>{filters}{table}", request["csrf"])


@authed
async def ticket_view(request: web.Request):
    store, settings = request.app["store"], request.app["settings"]
    t = _ticket(request)
    if t is None:
        return page("Not found", "<div class='warn'>Ticket not found.</div>", request["csrf"], 404)
    s = summary_of(store, t)
    msgs, logs = store.messages(t["id"]), store.files(t["id"])
    field = lambda k, v: f"<div class='field'><b>{e(k)}</b><span class='body'>{e(v) if v else '<span class=mut>Not stated</span>'}</span></div>"
    link = f"https://discord.com/channels/{t['guild_id']}/{t['thread_id']}"
    head = (f"<p><a href='/'>&larr; All tickets</a></p><h2>Ticket #{t['id']:04d}: {e(s.get('title') or 'Open ticket')}</h2>"
            f"<p><span class='badge'>{e(t['status'])}</span> <span class='mut'>Opened {e(fmt_ts(t['created_at']))} · "
            f"expires in {days_left(settings, t)} day(s)</span> · <a href='{e(link)}'>Open thread in Discord</a></p>")
    report = ""
    if s:
        report = ("<div class='panel'><h3>Bug report</h3>"
                  + field("Status", t["bug_status"]) + field("Version", s.get("version")) + field("Environment", s.get("environment"))
                  + field("Steps", s.get("steps")) + field("Staff findings", s.get("staff_findings"))
                  + field("Issue key", t["issue_key"]) + "</div>")
    actions = ""
    if t["status"] == "closed":
        c = e(request["csrf"])
        actions = ("<div class='panel'><h3>Actions</h3>"
                   f"<form class='inline' method='post' action='/ticket/{t['id']}/status'><input type='hidden' name='csrf' value='{c}'><input type='hidden' name='status' value='Fixed'><button class='green'>Mark fixed</button></form> "
                   f"<form class='inline' method='post' action='/ticket/{t['id']}/status'><input type='hidden' name='csrf' value='{c}'><input type='hidden' name='status' value='Needs info'><button class='grey'>Needs info</button></form> "
                   f"<a class='btn red' href='/ticket/{t['id']}/delete'>Delete data&hellip;</a></div>")
    else:
        actions = f"<div class='panel'><a class='btn red' href='/ticket/{t['id']}/delete'>Delete data&hellip;</a></div>"
    chat = "".join(
        f"<div class='msg'><span class='who'>{e(m['author'])}</span>{'<span class=staff>STAFF</span>' if m['role'] == 'staff' else ''}"
        f"<span class='t'>{e(fmt_ts(m['ts']))}</span><div class='body'>{e(m['content'])}</div>"
        + "".join(f"<div class='mut'>📎 {e(n)}</div>" for n in m.get("files", [])) + "</div>" for m in msgs
    ) or "<div class='mut'>No messages recorded.</div>"
    files = "".join(f"<details><summary>{e(n)} (masked)</summary><pre>{e(d)}</pre></details>" for n, d in logs) or "<div class='mut'>No log files.</div>"
    body = (head + report + actions + f"<div class='panel'><h3>Transcript ({len(msgs)} messages)</h3>{chat}</div>"
            f"<div class='panel'><h3>Log files</h3>{files}</div>")
    return page(f"Ticket #{t['id']:04d}", body, request["csrf"])


def _ticket(request: web.Request):
    try:
        return request.app["store"].ticket_by_id(int(request.match_info["tid"]))
    except ValueError:
        return None


async def sync_report_status(client, ticket, status: str) -> None:
    """Keep the report message in Discord in step with the dashboard."""
    if not (ticket["report_channel_id"] and ticket["report_message_id"]):
        return
    try:
        msg = await client.get_partial_messageable(ticket["report_channel_id"]).fetch_message(ticket["report_message_id"])
        embed = msg.embeds[0]
        for i, f in enumerate(embed.fields):
            if f.name == "Status":
                embed.set_field_at(i, name="Status", value=status, inline=f.inline)
        embed.colour = REPORT_COLOURS.get(status, embed.colour)
        await msg.edit(embed=embed)
    except Exception:
        log.warning("could not update the report message in Discord", exc_info=True)


@authed
async def set_status(request: web.Request):
    t = _ticket(request)
    status = str(request["form"].get("status", ""))
    if t is None or t["status"] != "closed" or status not in ("Fixed", "Needs info"):
        return page("Bad request", "<div class='warn'>Nothing changed.</div>", request["csrf"], 400)
    request.app["store"].set_bug_status(t["id"], status)
    log.info("dashboard: ticket %s marked %s", t["id"], status)
    await sync_report_status(request.app["client"], t, status)
    raise web.HTTPFound(f"/ticket/{t['id']}")


@authed
async def delete_confirm(request: web.Request):
    t = _ticket(request)
    if t is None:
        return page("Not found", "<div class='warn'>Ticket not found.</div>", request["csrf"], 404)
    body = (f"<div class='warn'><h3>Delete ticket #{t['id']:04d}?</h3>This permanently deletes the transcript, logs and summary, "
            f"and the report and transcript messages the bot posted in Discord. It cannot be undone.</div>"
            f"<form class='inline' method='post' action='/ticket/{t['id']}/delete'><input type='hidden' name='csrf' value='{e(request['csrf'])}'>"
            f"<button class='red'>Yes, delete everything</button></form> <a class='btn grey' href='/ticket/{t['id']}'>Cancel</a>")
    return page("Delete ticket", body, request["csrf"])


@authed
async def delete_do(request: web.Request):
    from .bot import erase_ticket  # imported late: bot.py imports this module

    t = _ticket(request)
    if t is None:
        raise web.HTTPFound("/")
    await erase_ticket(request.app["client"], t)
    log.info("dashboard: ticket %s deleted", t["id"])
    raise web.HTTPFound("/")


# ---------------------------------------------------------------- wiring
def build_app(client) -> web.Application:
    app = web.Application(middlewares=[security_headers])
    app["client"], app["settings"], app["store"], app["fails"] = client, client.settings, client.store, {}
    app.add_routes([
        web.get("/login", login_get), web.post("/login", login_post), web.post("/logout", logout),
        web.get("/", index), web.get("/ticket/{tid}", ticket_view),
        web.post("/ticket/{tid}/status", set_status),
        web.get("/ticket/{tid}/delete", delete_confirm), web.post("/ticket/{tid}/delete", delete_do),
    ])
    return app


async def start_dashboard(client) -> web.AppRunner:
    s = client.settings
    runner = web.AppRunner(build_app(client))
    await runner.setup()
    await web.TCPSite(runner, s.dashboard_host, s.dashboard_port).start()
    log.info("Staff dashboard on http://%s:%s", s.dashboard_host, s.dashboard_port)
    return runner
