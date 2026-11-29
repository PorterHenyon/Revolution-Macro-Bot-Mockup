from __future__ import annotations

import datetime as dt


def format_transcript(ticket_id: int, messages: list[dict]) -> str:
    """Plain-text transcript. `messages` are decrypted payloads in time order."""
    lines = [f"Ticket #{ticket_id:04d} transcript", ""]
    for m in messages:
        stamp = dt.datetime.fromtimestamp(m["ts"], dt.timezone.utc).strftime("%Y-%m-%d %H:%M")
        lines.append(f"[{stamp} UTC] {m['author']} ({m['role']}): {m['content']}".rstrip())
        for name in m.get("files", []):
            lines.append(f"    attachment: {name}")
    return "\n".join(lines) + "\n"
