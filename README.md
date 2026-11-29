# Revolution Macro Helper

A Discord bot for the Revolution Macro community (a Bee Swarm Simulator macro). A user opens a **consent-based support ticket**, support staff help them in a private thread, and when staff close the ticket the bot turns the conversation and attached log into a **structured bug report for the developer**.

The Discord screens below are designed in [`docs/mockup/index.html`](docs/mockup/index.html) (open it in a browser), and the bot is written to behave exactly like that mockup.

| Mockup tab | What the code does | Where |
|---|---|---|
| 1. User opens a ticket | `/ticketpanel` posts the consent notice and an **Open ticket** button; pressing it creates a private thread | `rmhelper/bot.py` (`OpenTicketView`, `handle_open_ticket`) |
| 2. Support conversation | A pinned recording banner; user and staff messages and text log files are masked and recorded, only inside that thread | `Helper.on_message`, `rmhelper/redact.py` |
| 3. Report to developer | `/close` has Gemini write the report; posts an embed with the masked log, related-ticket count, transcript link, and **Mark fixed / Needs info** buttons | `close_ticket`, `report_embed`, `BugButton` |
| 4. Privacy controls | `/mydata` (with transcript download), `/forgetme`, `/privacy`, auto-delete after 30 days | `ConfirmDelete`, `erase_ticket`, `purge_expired` |
| 5. Data flow | Encrypted at rest, AI inference only, staff-only delivery | `rmhelper/db.py`, `rmhelper/ai.py` |

## Privacy design
- **Consent first.** Nothing is recorded until the user presses Open ticket and has seen the notice. A recording banner is pinned in every ticket, and it tells staff it covers them too.
- **Scope.** Only ticket threads are read. No other channel, no DMs.
- **Masking.** Windows/Unix usernames in paths, Discord tokens, API keys, `password=`-style values, emails and IPs are masked *before* anything is stored or sent to the AI.
- **Encryption.** Message text, summaries and logs are Fernet-encrypted before they reach the database. User IDs are stored only as salted hashes. Also encrypt the disk or volume that holds the database and backups.
- **Retention.** Everything, including the report and transcript messages the bot posted to staff channels, is deleted after `RETENTION_DAYS` (default 30) or immediately on `/forgetme`.
- **No training.** Text goes to Gemini for inference only. Use a **paid-tier** Gemini key; free-tier terms allow Google to use content to improve its products.
- **Developer reports are temporary too.** They expire with the ticket, so copy what you need into your issue tracker.

## Setup
Use a **separate test application** first, never an app that other things already depend on.

1. In the [Developer Portal](https://discord.com/developers/applications) create an application, open **Bot**, enable **Message Content Intent** (instant for a new small app), and copy the token.
2. Invite it (replace `APP_ID`; permissions cover threads, embeds, files, pins and role mentions):
   ```
   https://discord.com/oauth2/authorize?client_id=APP_ID&scope=bot%20applications.commands&permissions=360777509888
   ```
3. Configure:
   ```bash
   python -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements.txt
   copy .env.example .env
   ```
   Fill in `.env`. Set `ALLOWED_GUILD_IDS` and `SYNC_GUILD_ID` to your test server's ID so the bot only works there and only registers its commands there.
4. Run:
   ```bash
   python -m rmhelper
   ```
5. In Discord: `/setup` (staff role, ticket channel, report channel, transcript channel; keep the last two staff-only), then `/ticketpanel`.

## Commands
| Command | Who | Does |
|---|---|---|
| `/setup` | Manage Server | Staff role and the four channels |
| `/ticketpanel` | Manage Server | Posts the Open ticket panel |
| `/close reason` | Staff | Closes the ticket, posts the report and transcript |
| `/mydata` | Anyone | Shows stored counts and expiry, downloads your transcript |
| `/forgetme` | Anyone | Deletes all your ticket data, with confirmation |
| `/privacy` | Anyone | Summary and contact |

## Staff dashboard
Set `DASHBOARD_PASSWORD` in `.env` and the bot also serves a staff web UI at `http://127.0.0.1:8080` (change with `DASHBOARD_HOST` / `DASHBOARD_PORT`). It reads the same encrypted data as the bot:
- ticket list with stats, search and filters
- ticket page: bug report, full transcript, masked logs, link to the Discord thread
- Mark fixed / Needs info (also updates the report message in Discord) and delete (removes the stored data and the bot's Discord messages)

Security: password login with a lockout after repeated failures, signed HttpOnly SameSite=Strict session cookie, CSRF tokens on every action, all output HTML-escaped, and no JavaScript (a strict Content-Security-Policy blocks scripts). It binds to localhost by default. Before exposing it, put it behind HTTPS (a reverse proxy or tunnel), set `DASHBOARD_SECURE=1`, and use a long random password.

## Safety rails
- Slash commands are pushed only if `SYNC_GUILD_ID` (one server, never touches global commands) or `SYNC_GLOBAL=1` is set. A global sync replaces an app's whole command list.
- `ALLOWED_GUILD_IDS` makes the bot ignore every other server.

## Tests
```bash
pip install -r requirements-dev.txt
pytest
```
Covers masking, encrypted storage, the ticket lifecycle, retention and the AI parsing helpers. The Discord interactions (buttons, threads, commands) are written against the mockup but still need a manual run in a test server. Record that run as the demo for Discord's review.

## Layout
```
rmhelper/   bot.py (Discord), db.py, ai.py, redact.py, transcript.py, config.py
tests/      pytest suite
docs/       mockup/index.html (design), application.md (Discord intent answers)
```
