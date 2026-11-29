import time

from cryptography.fernet import Fernet

from rmhelper.db import Store


def make_store(tmp_path):
    return Store(str(tmp_path / "t.db"), Fernet.generate_key().decode(), "salt")


def test_ticket_lifecycle_and_encryption(tmp_path):
    s = make_store(tmp_path)
    tid = s.create_ticket(1, 42)
    s.attach_thread(tid, 999)
    assert s.open_ticket_for_user(1, 42)["id"] == tid
    s.add_message(tid, {"ts": time.time(), "author": "BeeFan42", "role": "user", "content": "secret words", "files": []})
    s.add_file(tid, "macro-log.txt", "log body")
    assert s.messages(tid)[0]["content"] == "secret words"
    assert s.files(tid) == [("macro-log.txt", "log body")]
    # nothing readable at rest
    raw = s.db.execute("SELECT payload FROM messages").fetchone()["payload"]
    assert b"secret words" not in raw
    assert s.counts(tid) == (1, 1)


def test_raw_user_id_not_stored(tmp_path):
    s = make_store(tmp_path)
    s.create_ticket(1, 123456789012345678)
    row = s.db.execute("SELECT * FROM tickets").fetchone()
    assert "123456789012345678" not in "".join(str(v) for v in tuple(row))


def test_close_related_and_delete(tmp_path):
    s = make_store(tmp_path)
    a, b = s.create_ticket(1, 1), s.create_ticket(1, 2)
    for t in (a, b):
        s.attach_thread(t, 100 + t)
        s.close_ticket(t, summary={"title": "x"}, issue_key="sprout-step-stall", bug_status="Reproduced",
                       report_channel_id=1, report_message_id=2, transcript_channel_id=3, transcript_message_id=4)
    assert s.related_count("sprout-step-stall", a) == 1
    assert s.related_count(None, a) == 0
    s.add_message(a, {"ts": 1.0, "author": "x", "role": "user", "content": "c", "files": []})
    s.delete_ticket(a)
    assert s.ticket_by_thread(101) is None
    assert s.counts(a) == (0, 0)


def test_expired_and_user_lookup(tmp_path):
    s = make_store(tmp_path)
    t = s.create_ticket(1, 7)
    s.db.execute("UPDATE tickets SET created_at=? WHERE id=?", (time.time() - 40 * 86400, t))
    s.db.commit()
    assert [r["id"] for r in s.expired(30)] == [t]
    assert len(s.tickets_for_user(7)) == 1
    assert s.tickets_for_user(8) == []


def test_settings_roundtrip(tmp_path):
    s = make_store(tmp_path)
    s.set_settings(5, staff_role_id=1, panel_channel_id=2, report_channel_id=3, transcript_channel_id=4)
    row = s.get_settings(5)
    assert (row["staff_role_id"], row["transcript_channel_id"]) == (1, 4)
