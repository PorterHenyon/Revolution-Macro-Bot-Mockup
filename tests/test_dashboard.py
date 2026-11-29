import asyncio
import re
import time
from types import SimpleNamespace

from aiohttp.test_utils import TestClient, TestServer
from cryptography.fernet import Fernet

from rmhelper.config import Settings
from rmhelper.dashboard import build_app
from rmhelper.db import Store

PASSWORD = "correct horse battery"


def make(tmp_path):
    key = Fernet.generate_key().decode()
    settings = Settings(discord_token="x", gemini_api_key="x", encryption_key=key, user_hash_salt="s",
                        dashboard_password=PASSWORD)
    store = Store(str(tmp_path / "d.db"), key, "s")
    tid = store.create_ticket(1, 42)
    store.attach_thread(tid, 555)
    store.add_message(tid, {"ts": time.time(), "author": "Bee<b>Fan", "role": "user",
                            "content": "<script>alert(1)</script> macro stops", "files": []})
    store.add_file(tid, "macro-log.txt", "line <img src=x onerror=alert(1)>")
    store.close_ticket(tid, summary={"title": "Sprout stall", "version": "v2.3", "environment": "1080p",
                                     "steps": "run 20 min", "staff_findings": "timeout", "issue_key": "sprout"},
                       issue_key="sprout", bug_status="Reproduced by staff", report_channel_id=1, report_message_id=2,
                       transcript_channel_id=3, transcript_message_id=4)
    return SimpleNamespace(settings=settings, store=store), tid


def run(tmp_path, scenario):
    client_obj, tid = make(tmp_path)

    async def main():
        async with TestClient(TestServer(build_app(client_obj))) as c:
            return await scenario(c, tid)

    return asyncio.run(main())


async def login(c):
    r = await c.post("/login", data={"password": PASSWORD}, allow_redirects=False)
    assert r.status == 302


def test_requires_login(tmp_path):
    async def scenario(c, tid):
        r = await c.get("/", allow_redirects=False)
        assert r.status == 302 and r.headers["Location"] == "/login"
        r = await c.get(f"/ticket/{tid}", allow_redirects=False)
        assert r.status == 302

    run(tmp_path, scenario)


def test_wrong_password_and_rate_limit(tmp_path):
    async def scenario(c, tid):
        for _ in range(5):
            r = await c.post("/login", data={"password": "nope"}, allow_redirects=False)
            assert r.status == 401
        r = await c.post("/login", data={"password": PASSWORD}, allow_redirects=False)
        assert r.status == 429  # locked out even with the right password

    run(tmp_path, scenario)


def test_ticket_page_escapes_html_and_sets_csp(tmp_path):
    async def scenario(c, tid):
        await login(c)
        r = await c.get(f"/ticket/{tid}")
        text = await r.text()
        assert r.status == 200
        assert "<script>alert(1)</script>" not in text
        assert "&lt;script&gt;alert(1)&lt;/script&gt;" in text
        assert "<img src=x" not in text
        assert "default-src 'none'" in r.headers["Content-Security-Policy"]
        assert "Sprout stall" in text

    run(tmp_path, scenario)


def test_list_search_and_filters(tmp_path):
    async def scenario(c, tid):
        await login(c)
        assert "Sprout stall" in await (await c.get("/?q=sprout")).text()
        assert "Sprout stall" not in await (await c.get("/?q=zzz")).text()
        assert "Sprout stall" not in await (await c.get("/?status=open")).text()

    run(tmp_path, scenario)


def test_post_requires_csrf_token(tmp_path):
    async def scenario(c, tid):
        await login(c)
        r = await c.post(f"/ticket/{tid}/status", data={"status": "Fixed"}, allow_redirects=False)
        assert r.status == 403
        page = await (await c.get(f"/ticket/{tid}")).text()
        token = re.search(r'name="csrf" value="([0-9a-f]+)"', page).group(1)
        r = await c.post(f"/ticket/{tid}/status", data={"status": "Fixed", "csrf": token}, allow_redirects=False)
        assert r.status == 302
        assert "Fixed" in await (await c.get(f"/ticket/{tid}")).text()

    run(tmp_path, scenario)
