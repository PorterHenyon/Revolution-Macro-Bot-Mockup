"""Encrypted storage. Message text, summaries and logs are Fernet-encrypted before they touch disk."""
from __future__ import annotations

import hashlib
import json
import sqlite3
import time

from cryptography.fernet import Fernet

SCHEMA = """
CREATE TABLE IF NOT EXISTS settings(
  guild_id INTEGER PRIMARY KEY, staff_role_id INTEGER, panel_channel_id INTEGER,
  report_channel_id INTEGER, transcript_channel_id INTEGER);
CREATE TABLE IF NOT EXISTS tickets(
  id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id INTEGER NOT NULL, thread_id INTEGER NOT NULL DEFAULT 0,
  user_hash TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open',
  created_at REAL NOT NULL, closed_at REAL, summary BLOB, issue_key TEXT, bug_status TEXT,
  report_channel_id INTEGER, report_message_id INTEGER,
  transcript_channel_id INTEGER, transcript_message_id INTEGER);
CREATE INDEX IF NOT EXISTS idx_tickets_thread ON tickets(thread_id);
CREATE INDEX IF NOT EXISTS idx_tickets_user ON tickets(user_hash);
CREATE INDEX IF NOT EXISTS idx_tickets_key ON tickets(issue_key);
CREATE TABLE IF NOT EXISTS messages(
  id INTEGER PRIMARY KEY AUTOINCREMENT, ticket_id INTEGER NOT NULL, ts REAL NOT NULL, payload BLOB NOT NULL);
CREATE INDEX IF NOT EXISTS idx_messages_ticket ON messages(ticket_id);
CREATE TABLE IF NOT EXISTS files(
  id INTEGER PRIMARY KEY AUTOINCREMENT, ticket_id INTEGER NOT NULL, name BLOB NOT NULL, data BLOB NOT NULL);
CREATE INDEX IF NOT EXISTS idx_files_ticket ON files(ticket_id);
"""

_SETTING_COLUMNS = {"staff_role_id", "panel_channel_id", "report_channel_id", "transcript_channel_id"}


class Store:
    def __init__(self, path: str, encryption_key: str, salt: str):
        self.db = sqlite3.connect(path)
        self.db.row_factory = sqlite3.Row
        self.db.executescript(SCHEMA)
        self._fernet = Fernet(encryption_key.encode())
        self._salt = salt

    # -- crypto helpers -------------------------------------------------
    def uhash(self, user_id: int) -> str:
        """Raw user IDs are never stored; deletion and lookups use this salted hash."""
        return hashlib.sha256(f"{self._salt}:{user_id}".encode()).hexdigest()

    def enc(self, obj) -> bytes:
        return self._fernet.encrypt(json.dumps(obj).encode())

    def dec(self, blob: bytes):
        return json.loads(self._fernet.decrypt(blob).decode())

    # -- guild settings -------------------------------------------------
    def get_settings(self, guild_id: int):
        return self.db.execute("SELECT * FROM settings WHERE guild_id=?", (guild_id,)).fetchone()

    def set_settings(self, guild_id: int, **values) -> None:
        self.db.execute("INSERT OR IGNORE INTO settings(guild_id) VALUES(?)", (guild_id,))
        for key, value in values.items():
            if key not in _SETTING_COLUMNS:
                raise ValueError(key)
            self.db.execute(f"UPDATE settings SET {key}=? WHERE guild_id=?", (value, guild_id))
        self.db.commit()

    # -- tickets --------------------------------------------------------
    def create_ticket(self, guild_id: int, user_id: int) -> int:
        cur = self.db.execute(
            "INSERT INTO tickets(guild_id,user_hash,created_at) VALUES(?,?,?)",
            (guild_id, self.uhash(user_id), time.time()),
        )
        self.db.commit()
        return cur.lastrowid

    def attach_thread(self, ticket_id: int, thread_id: int) -> None:
        self.db.execute("UPDATE tickets SET thread_id=? WHERE id=?", (thread_id, ticket_id))
        self.db.commit()

    def open_ticket_for_user(self, guild_id: int, user_id: int):
        return self.db.execute(
            "SELECT * FROM tickets WHERE guild_id=? AND user_hash=? AND status='open' AND thread_id!=0",
            (guild_id, self.uhash(user_id)),
        ).fetchone()

    def ticket_by_id(self, ticket_id: int):
        return self.db.execute("SELECT * FROM tickets WHERE id=?", (ticket_id,)).fetchone()

    def list_tickets(self):
        return self.db.execute("SELECT * FROM tickets WHERE thread_id!=0 ORDER BY id DESC").fetchall()

    def ticket_by_thread(self, thread_id: int):
        return self.db.execute("SELECT * FROM tickets WHERE thread_id=?", (thread_id,)).fetchone()

    def tickets_for_user(self, user_id: int):
        return self.db.execute(
            "SELECT * FROM tickets WHERE user_hash=? ORDER BY id", (self.uhash(user_id),)
        ).fetchall()

    def add_message(self, ticket_id: int, payload: dict) -> None:
        self.db.execute(
            "INSERT INTO messages(ticket_id,ts,payload) VALUES(?,?,?)", (ticket_id, payload["ts"], self.enc(payload))
        )
        self.db.commit()

    def add_file(self, ticket_id: int, name: str, text: str) -> None:
        self.db.execute(
            "INSERT INTO files(ticket_id,name,data) VALUES(?,?,?)", (ticket_id, self.enc(name), self.enc(text))
        )
        self.db.commit()

    def messages(self, ticket_id: int) -> list[dict]:
        rows = self.db.execute("SELECT payload FROM messages WHERE ticket_id=? ORDER BY ts,id", (ticket_id,))
        return [self.dec(r["payload"]) for r in rows]

    def files(self, ticket_id: int) -> list[tuple[str, str]]:
        rows = self.db.execute("SELECT name,data FROM files WHERE ticket_id=? ORDER BY id", (ticket_id,))
        return [(self.dec(r["name"]), self.dec(r["data"])) for r in rows]

    def counts(self, ticket_id: int) -> tuple[int, int]:
        m = self.db.execute("SELECT COUNT(*) FROM messages WHERE ticket_id=?", (ticket_id,)).fetchone()[0]
        f = self.db.execute("SELECT COUNT(*) FROM files WHERE ticket_id=?", (ticket_id,)).fetchone()[0]
        return m, f

    def close_ticket(self, ticket_id: int, *, summary: dict, issue_key: str | None, bug_status: str,
                     report_channel_id: int, report_message_id: int,
                     transcript_channel_id: int, transcript_message_id: int) -> None:
        self.db.execute(
            """UPDATE tickets SET status='closed', closed_at=?, summary=?, issue_key=?, bug_status=?,
               report_channel_id=?, report_message_id=?, transcript_channel_id=?, transcript_message_id=?
               WHERE id=?""",
            (time.time(), self.enc(summary), issue_key, bug_status, report_channel_id, report_message_id,
             transcript_channel_id, transcript_message_id, ticket_id),
        )
        self.db.commit()

    def set_bug_status(self, ticket_id: int, status: str) -> None:
        self.db.execute("UPDATE tickets SET bug_status=? WHERE id=?", (status, ticket_id))
        self.db.commit()

    def related_count(self, issue_key: str | None, exclude_id: int, days: int = 7) -> int:
        if not issue_key:
            return 0
        cutoff = time.time() - days * 86400
        return self.db.execute(
            "SELECT COUNT(*) FROM tickets WHERE issue_key=? AND id!=? AND status='closed' AND closed_at>?",
            (issue_key, exclude_id, cutoff),
        ).fetchone()[0]

    def delete_ticket(self, ticket_id: int) -> None:
        self.db.execute("DELETE FROM messages WHERE ticket_id=?", (ticket_id,))
        self.db.execute("DELETE FROM files WHERE ticket_id=?", (ticket_id,))
        self.db.execute("DELETE FROM tickets WHERE id=?", (ticket_id,))
        self.db.commit()

    def expired(self, retention_days: int):
        cutoff = time.time() - retention_days * 86400
        return self.db.execute(
            "SELECT * FROM tickets WHERE COALESCE(closed_at, created_at) < ?", (cutoff,)
        ).fetchall()
