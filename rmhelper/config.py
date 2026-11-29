from __future__ import annotations

import os
from dataclasses import dataclass

from dotenv import load_dotenv


@dataclass(frozen=True)
class Settings:
    discord_token: str
    gemini_api_key: str
    encryption_key: str
    user_hash_salt: str
    ai_model: str = "gemini-2.5-flash"
    retention_days: int = 30
    contact_email: str = ""
    privacy_url: str = "https://revolutionmacro.com/legal/discord-bot/privacy.html"
    # Safety rails: the bot ignores every server not listed here (empty = no restriction).
    allowed_guild_ids: frozenset = frozenset()
    # Slash commands are only pushed when you ask. Guild sync never touches global commands.
    sync_guild_id: int | None = None
    sync_global: bool = False
    db_path: str = "helper.db"
    # Staff dashboard. Disabled unless DASHBOARD_PASSWORD is set. Binds to localhost by default;
    # put it behind HTTPS (reverse proxy or tunnel) before exposing it.
    dashboard_password: str = ""
    dashboard_host: str = "127.0.0.1"
    dashboard_port: int = 8080
    dashboard_secure: bool = False  # set 1 when served over HTTPS so cookies are Secure


def _need(key: str) -> str:
    value = os.environ.get(key, "").strip()
    if not value:
        raise SystemExit(f"Missing {key}. Copy .env.example to .env and fill it in.")
    return value


def load_settings() -> Settings:
    load_dotenv(override=True)  # .env wins over stale system environment variables
    allowed = frozenset(int(x) for x in os.environ.get("ALLOWED_GUILD_IDS", "").replace(" ", "").split(",") if x)
    sync_guild = os.environ.get("SYNC_GUILD_ID", "").strip()
    return Settings(
        discord_token=_need("DISCORD_TOKEN"),
        gemini_api_key=_need("GEMINI_API_KEY"),
        encryption_key=_need("ENCRYPTION_KEY"),
        user_hash_salt=_need("USER_HASH_SALT"),
        ai_model=os.environ.get("AI_MODEL", "gemini-2.5-flash").strip(),
        retention_days=int(os.environ.get("RETENTION_DAYS", "30")),
        contact_email=os.environ.get("CONTACT_EMAIL", "").strip(),
        privacy_url=os.environ.get("PRIVACY_URL", Settings.privacy_url).strip(),
        allowed_guild_ids=allowed,
        sync_guild_id=int(sync_guild) if sync_guild else None,
        sync_global=os.environ.get("SYNC_GLOBAL", "") == "1",
        db_path=os.environ.get("DB_PATH", "helper.db"),
        dashboard_password=os.environ.get("DASHBOARD_PASSWORD", ""),
        dashboard_host=os.environ.get("DASHBOARD_HOST", "127.0.0.1").strip(),
        dashboard_port=int(os.environ.get("DASHBOARD_PORT", "8080")),
        dashboard_secure=os.environ.get("DASHBOARD_SECURE", "") == "1",
    )
