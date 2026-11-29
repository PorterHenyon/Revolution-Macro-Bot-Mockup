"""Mask personal data and secrets before anything is stored or sent anywhere."""
from __future__ import annotations

import re

_RULES = [
    # Windows / Unix home folders: keep the structure, drop the username.
    (re.compile(r"(?i)([A-Z]:[\\/]+Users[\\/]+)[^\\/\s\"'<>|]+"), r"\1<user>"),
    (re.compile(r"(/home/|/Users/)[^/\s\"'<>|]+"), r"\1<user>"),
    # Discord bot / user tokens.
    (re.compile(r"[A-Za-z0-9_-]{23,28}\.[A-Za-z0-9_-]{6,7}\.[A-Za-z0-9_-]{27,}"), "<discord-token>"),
    # Common API key shapes.
    (re.compile(r"\bsk-[A-Za-z0-9_-]{16,}"), "<api-key>"),
    (re.compile(r"\bAIza[0-9A-Za-z_-]{30,}"), "<api-key>"),
    (re.compile(r"\bgh[pousr]_[A-Za-z0-9]{30,}"), "<api-key>"),
    # key=value style secrets.
    (re.compile(r"(?i)\b(token|password|passwd|secret|api[_-]?key)\b(\s*[=:]\s*)\S+"), r"\1\2<redacted>"),
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"), "<email>"),
    (re.compile(r"\b(?:\d{1,3}\.){3}\d{1,3}\b"), "<ip>"),
]


def mask_text(text: str) -> str:
    for pattern, repl in _RULES:
        text = pattern.sub(repl, text)
    return text
