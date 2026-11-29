# Recording script: the real bot in a test server (about 2 minutes)

Discord's form asks for a link to screenshots or video "that demonstrates your desired use case working within a Discord server". Record the real bot, running, with no edits that hide anything.

## Setup (once)
1. Create a **separate test application** (Developer Portal > New Application), enable Message Content Intent, copy its token into `.env`.
2. Make a private test server with: `#open-a-ticket`, `#dev-bug-reports` (staff only), `#ticket-transcripts` (staff only), and a Staff role. Use two accounts (a "user" and a "staff" account) so both sides of the conversation are real.
3. In `.env` set `ALLOWED_GUILD_IDS` and `SYNC_GUILD_ID` to the test server, plus `DASHBOARD_PASSWORD`.
4. `python -m rmhelper`, then in Discord run `/setup` and `/ticketpanel`.

## Shots
1. **Panel (10s).** Show the Open ticket panel with the recording notice and the Privacy policy button.
2. **Open a ticket (10s).** As the user, press Open ticket. Show the private thread with the pinned recording banner.
3. **Conversation (30s).** User: "macro keeps stopping at the sprout step after about 20 min". Staff: ask for version and log. User: "v2.3, 1080p", attach a small `macro-log.txt`. Staff: "Reproduced, passing to the dev."
4. **Close (15s).** Staff runs `/close reason: Reproduced by staff`.
5. **Developer report (15s).** Show the report embed in `#dev-bug-reports` (summary, version, masked log, transcript link). Press Mark fixed.
6. **Staff dashboard (20s).** Open `http://127.0.0.1:8080`, log in, show the ticket list, open the ticket and its transcript.
7. **Privacy (20s).** As the user run `/mydata`, then `/forgetme` and confirm. Show that the report and transcript messages disappear and the dashboard no longer lists the ticket.

## Tips
- Say or caption what each step is. Keep fake data obviously fake.
- Don't show tokens, `.env`, or your real server members.
- Upload as an unlisted video (YouTube/Loom) and paste the link into the form.
