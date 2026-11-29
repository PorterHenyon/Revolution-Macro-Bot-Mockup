"""Discord bot. Every screen here mirrors a tab in docs/mockup/index.html."""
from __future__ import annotations

import io
import logging
import time

import discord
from discord import app_commands
from discord.ext import tasks

from .ai import Summarizer
from .config import Settings, load_settings
from .dashboard import start_dashboard
from .db import Store
from .redact import mask_text
from .transcript import format_transcript

log = logging.getLogger("rmhelper")

TEXT_EXTENSIONS = (".txt", ".log", ".json", ".csv", ".ini", ".cfg")
MAX_LOG_BYTES = 512 * 1024
MAX_LOGS_IN_REPORT = 5

REASONS = {
    "reproduced": "Reproduced by staff",
    "needs_info": "Needs more info",
    "not_a_bug": "Not a bug",
    "resolved": "Resolved with user",
    "other": "Closed",
}

RECORDING_BANNER = (
    "🔴 Recording is on for this ticket. The conversation and attached files are analyzed by AI and sent to the "
    "developer as a bug report. Use /forgetme to delete it. Staff: this applies to your messages here too."
)


class Helper(discord.Client):
    def __init__(self, settings: Settings, store: Store, summarizer: Summarizer):
        intents = discord.Intents.default()
        intents.message_content = True  # privileged: required to read ticket-thread messages
        super().__init__(intents=intents)
        self.settings = settings
        self.store = store
        self.summarizer = summarizer
        self.tree = app_commands.CommandTree(self)

    async def setup_hook(self):
        self.add_view(OpenTicketView())
        self.add_dynamic_items(BugButton)
        register_commands(self)
        # Syncing replaces the app's command list, so it only happens when explicitly requested.
        if self.settings.sync_guild_id:
            guild = discord.Object(self.settings.sync_guild_id)
            self.tree.copy_global_to(guild=guild)
            await self.tree.sync(guild=guild)
            log.info("Synced commands to guild %s only", guild.id)
        elif self.settings.sync_global:
            await self.tree.sync()
            log.info("Synced commands globally")
        purge_expired.start(self)
        if self.settings.dashboard_password:
            self._dashboard = await start_dashboard(self)

    async def close(self):
        if getattr(self, "_dashboard", None):
            await self._dashboard.cleanup()
        await super().close()

    async def on_ready(self):
        log.info("Logged in as %s", self.user)

    def guild_ok(self, guild_id: int | None) -> bool:
        allowed = self.settings.allowed_guild_ids
        return guild_id is not None and (not allowed or guild_id in allowed)

    # Tab 2: the conversation inside a ticket thread is recorded; nothing else is read.
    async def on_message(self, msg: discord.Message):
        if msg.author.bot or not isinstance(msg.channel, discord.Thread) or not self.guild_ok(msg.guild and msg.guild.id):
            return
        ticket = self.store.ticket_by_thread(msg.channel.id)
        if not ticket or ticket["status"] != "open":
            return
        cfg = self.store.get_settings(msg.guild.id)
        role = "staff" if is_staff(msg.author, cfg) else "user"
        names = []
        for att in msg.attachments:
            if att.size <= MAX_LOG_BYTES and att.filename.lower().endswith(TEXT_EXTENSIONS):
                try:
                    text = (await att.read()).decode("utf-8", "replace")
                    self.store.add_file(ticket["id"], att.filename, mask_text(text))
                    names.append(att.filename)
                    continue
                except discord.HTTPException:
                    log.exception("could not read attachment")
            names.append(f"{att.filename} (not stored)")
        content = mask_text(msg.content)
        if content or names:
            self.store.add_message(
                ticket["id"],
                {"ts": time.time(), "author": msg.author.display_name, "role": role, "content": content, "files": names},
            )


def is_staff(member, cfg) -> bool:
    if not isinstance(member, discord.Member):
        return False
    if member.guild_permissions.manage_guild:
        return True
    return bool(cfg and cfg["staff_role_id"] and any(r.id == cfg["staff_role_id"] for r in member.roles))


# ---------------------------------------------------------------- Tab 1: open a ticket
class OpenTicketView(discord.ui.View):
    def __init__(self, privacy_url: str | None = None):
        super().__init__(timeout=None)
        if privacy_url:
            self.add_item(discord.ui.Button(label="Privacy policy", style=discord.ButtonStyle.link, url=privacy_url))

    @discord.ui.button(label="Open ticket", style=discord.ButtonStyle.success, custom_id="rm:open_ticket")
    async def open_ticket(self, interaction: discord.Interaction, _button: discord.ui.Button):
        await handle_open_ticket(interaction)


def panel_embed(retention_days: int) -> discord.Embed:
    e = discord.Embed(title="Need help with Revolution Macro?", colour=discord.Colour.blurple())
    e.add_field(name="How it works", value="Press Open ticket. A private thread is created with you and the support staff.", inline=False)
    e.add_field(
        name="Recording",
        value=("By opening a ticket you agree that this conversation (you, support staff and files you attach) is "
               "recorded and analyzed by AI to make a bug report for the developer."),
        inline=False,
    )
    e.add_field(name="Kept for", value=f"{retention_days} days, encrypted. Delete any time with /forgetme.", inline=False)
    e.add_field(name="Not recorded", value="Everything outside ticket threads.", inline=False)
    return e


async def handle_open_ticket(interaction: discord.Interaction):
    client: Helper = interaction.client
    if not client.guild_ok(interaction.guild_id):
        return await interaction.response.send_message("This bot isn't enabled on this server.", ephemeral=True)
    cfg = client.store.get_settings(interaction.guild_id)
    if not cfg or not all(cfg[k] for k in ("staff_role_id", "panel_channel_id", "report_channel_id", "transcript_channel_id")):
        return await interaction.response.send_message("Tickets aren't set up yet. Ask an admin to run /setup.", ephemeral=True)
    existing = client.store.open_ticket_for_user(interaction.guild_id, interaction.user.id)
    if existing:
        return await interaction.response.send_message(f"You already have an open ticket: <#{existing['thread_id']}>", ephemeral=True)
    channel = interaction.guild.get_channel(cfg["panel_channel_id"])
    if not isinstance(channel, discord.TextChannel):
        return await interaction.response.send_message("The ticket channel is missing. Ask an admin to run /setup.", ephemeral=True)

    await interaction.response.defer(ephemeral=True)
    ticket_id = client.store.create_ticket(interaction.guild_id, interaction.user.id)
    try:
        thread = await channel.create_thread(
            name=f"ticket-{ticket_id:04d}",
            type=discord.ChannelType.private_thread,
            invitable=False,
            auto_archive_duration=10080,
        )
        await thread.add_user(interaction.user)
        client.store.attach_thread(ticket_id, thread.id)
        banner = discord.Embed(description=RECORDING_BANNER, colour=discord.Colour.red())
        sent = await thread.send(
            content=f"{interaction.user.mention} <@&{cfg['staff_role_id']}>",
            embed=banner,
            allowed_mentions=discord.AllowedMentions(users=True, roles=True),
        )
        try:
            await sent.pin()
        except discord.HTTPException:
            pass
    except discord.HTTPException:
        log.exception("ticket creation failed")
        client.store.delete_ticket(ticket_id)
        return await interaction.followup.send("I couldn't create the ticket thread. Ask an admin to check my permissions.", ephemeral=True)

    e = discord.Embed(
        title=f"Ticket created: {thread.mention}",
        description="Only you and support staff can see it.",
        colour=discord.Colour.green(),
    )
    await interaction.followup.send(embed=e, ephemeral=True)


# ---------------------------------------------------------------- Tab 3: report to developer
class BugButton(discord.ui.DynamicItem[discord.ui.Button], template=r"bug:(?P<action>fixed|info):(?P<tid>[0-9]+)"):
    LABELS = {"fixed": ("Mark fixed", discord.ButtonStyle.success), "info": ("Needs info", discord.ButtonStyle.secondary)}

    def __init__(self, action: str, ticket_id: int):
        label, style = self.LABELS[action]
        super().__init__(discord.ui.Button(label=label, style=style, custom_id=f"bug:{action}:{ticket_id}"))
        self.action = action
        self.ticket_id = ticket_id

    @classmethod
    async def from_custom_id(cls, interaction, item, match):
        return cls(match["action"], int(match["tid"]))

    async def callback(self, interaction: discord.Interaction):
        client: Helper = interaction.client
        cfg = client.store.get_settings(interaction.guild_id)
        if not is_staff(interaction.user, cfg):
            return await interaction.response.send_message("Only staff can change a report's status.", ephemeral=True)
        status = "Fixed" if self.action == "fixed" else "Needs info"
        colour = discord.Colour.green() if self.action == "fixed" else discord.Colour.gold()
        client.store.set_bug_status(self.ticket_id, status)
        embed = interaction.message.embeds[0]
        for i, field in enumerate(embed.fields):
            if field.name == "Status":
                embed.set_field_at(i, name="Status", value=status, inline=field.inline)
        embed.colour = colour
        await interaction.response.edit_message(embed=embed)


def report_view(ticket_id: int) -> discord.ui.View:
    view = discord.ui.View(timeout=None)
    view.add_item(BugButton("fixed", ticket_id))
    view.add_item(BugButton("info", ticket_id))
    return view


def report_embed(ticket_id: int, summary: dict, status: str, log_names: list[str], related: int, transcript_url: str) -> discord.Embed:
    e = discord.Embed(title=f"Bug from ticket #{ticket_id:04d}: {summary['title']}"[:256], colour=discord.Colour.blurple())

    def field(name, value):
        e.add_field(name=name, value=(value or "Not stated")[:1024], inline=False)

    field("Status", status)
    field("Version", summary.get("version"))
    field("Environment", summary.get("environment"))
    field("Steps", summary.get("steps"))
    field("Staff findings", summary.get("staff_findings"))
    field("Log", ", ".join(f"{n} (masked)" for n in log_names) if log_names else "None attached")
    field("Related", f"{related} other ticket(s) this week" if related else "No other tickets this week")
    field("Transcript", f"[Open in transcripts ↗]({transcript_url})")
    return e


async def close_ticket(interaction: discord.Interaction, reason: str):
    client: Helper = interaction.client
    store = client.store
    thread = interaction.channel
    ticket = store.ticket_by_thread(thread.id) if isinstance(thread, discord.Thread) else None
    cfg = store.get_settings(interaction.guild_id) if interaction.guild_id else None
    if not ticket or ticket["status"] != "open":
        return await interaction.response.send_message("Run this inside an open ticket thread.", ephemeral=True)
    if not is_staff(interaction.user, cfg):
        return await interaction.response.send_message("Only staff can close tickets.", ephemeral=True)
    rchan = interaction.guild.get_channel(cfg["report_channel_id"])
    tchan = interaction.guild.get_channel(cfg["transcript_channel_id"])
    if not isinstance(rchan, discord.abc.Messageable) or not isinstance(tchan, discord.abc.Messageable):
        return await interaction.response.send_message("Report or transcript channel is missing. Run /setup again.", ephemeral=True)

    await interaction.response.defer(ephemeral=True)
    tid = ticket["id"]
    messages = store.messages(tid)
    logs = store.files(tid)
    text = format_transcript(tid, messages)
    status_label = REASONS[reason]

    summary = await client.summarizer.summarize(text, logs)
    if summary is None:
        summary = {"title": f"Ticket #{tid:04d} (AI summary unavailable)", "version": None, "environment": None,
                   "steps": None, "staff_findings": "AI summary failed. Read the transcript.", "issue_key": None}

    transcript_msg = await tchan.send(
        f"Transcript for ticket #{tid:04d}",
        file=discord.File(io.BytesIO(text.encode()), filename=f"ticket-{tid:04d}.txt"),
    )
    related = store.related_count(summary.get("issue_key"), tid)
    embed = report_embed(tid, summary, status_label, [n for n, _ in logs[:MAX_LOGS_IN_REPORT]], related, transcript_msg.jump_url)
    report_msg = await rchan.send(
        embed=embed,
        files=[discord.File(io.BytesIO(data.encode()), filename=name) for name, data in logs[:MAX_LOGS_IN_REPORT]],
        view=report_view(tid),
    )
    store.close_ticket(
        tid, summary=summary, issue_key=summary.get("issue_key"), bug_status=status_label,
        report_channel_id=rchan.id, report_message_id=report_msg.id,
        transcript_channel_id=tchan.id, transcript_message_id=transcript_msg.id,
    )
    await thread.send(f"Ticket closed ({status_label}). Thanks! Recording has stopped.")
    try:
        await thread.edit(archived=True, locked=True)
    except discord.HTTPException:
        log.warning("could not archive thread")
    await interaction.followup.send(f"Closed. Report posted: {report_msg.jump_url}", ephemeral=True)


# ---------------------------------------------------------------- Tab 4: privacy controls
async def erase_ticket(client: Helper, ticket) -> None:
    """Remove every copy: database rows plus the Discord messages the bot posted."""
    for chan_key, msg_key in (("report_channel_id", "report_message_id"), ("transcript_channel_id", "transcript_message_id")):
        if ticket[chan_key] and ticket[msg_key]:
            try:
                await client.get_partial_messageable(ticket[chan_key]).get_partial_message(ticket[msg_key]).delete()
            except discord.HTTPException:
                pass
    if ticket["thread_id"]:
        try:
            thread = client.get_channel(ticket["thread_id"]) or await client.fetch_channel(ticket["thread_id"])
            if isinstance(thread, discord.Thread) and not thread.archived:
                await thread.send("This ticket's recorded data was deleted. Recording has stopped.")
                await thread.edit(archived=True, locked=True)
        except discord.HTTPException:
            pass
    client.store.delete_ticket(ticket["id"])


class ConfirmDelete(discord.ui.View):
    def __init__(self, user_id: int):
        super().__init__(timeout=120)
        self.user_id = user_id

    @discord.ui.button(label="Delete", style=discord.ButtonStyle.danger)
    async def confirm(self, interaction: discord.Interaction, _b):
        if interaction.user.id != self.user_id:
            return
        await interaction.response.defer()
        tickets = interaction.client.store.tickets_for_user(self.user_id)
        for t in tickets:
            await erase_ticket(interaction.client, t)
        await interaction.edit_original_response(content=f"Deleted {len(tickets)} ticket(s) and their recorded data.", view=None)

    @discord.ui.button(label="Cancel", style=discord.ButtonStyle.secondary)
    async def cancel(self, interaction: discord.Interaction, _b):
        if interaction.user.id == self.user_id:
            await interaction.response.edit_message(content="Cancelled.", view=None)


class DownloadView(discord.ui.View):
    def __init__(self, user_id: int):
        super().__init__(timeout=300)
        self.user_id = user_id

    @discord.ui.button(label="Download my transcript", style=discord.ButtonStyle.secondary)
    async def download(self, interaction: discord.Interaction, _b):
        if interaction.user.id != self.user_id:
            return
        store = interaction.client.store
        parts = [format_transcript(t["id"], store.messages(t["id"])) for t in store.tickets_for_user(self.user_id)]
        data = "\n".join(parts) or "No stored tickets."
        await interaction.response.send_message(
            file=discord.File(io.BytesIO(data.encode()), filename="my-transcripts.txt"), ephemeral=True
        )


async def purge_loop(client: Helper):
    expired = client.store.expired(client.settings.retention_days)
    for t in expired:
        await erase_ticket(client, t)
    if expired:
        log.info("Purged %d expired ticket(s)", len(expired))


@tasks.loop(hours=1)
async def purge_expired(client: Helper):
    try:
        await purge_loop(client)
    except Exception:
        log.exception("purge failed")


# ---------------------------------------------------------------- commands
def register_commands(client: Helper) -> None:
    tree = client.tree

    @tree.command(name="setup", description="Configure tickets: staff role and the four channels")
    @app_commands.guild_only()
    @app_commands.default_permissions(manage_guild=True)
    @app_commands.checks.has_permissions(manage_guild=True)
    async def setup(i: discord.Interaction, staff_role: discord.Role, panel_channel: discord.TextChannel,
                    report_channel: discord.TextChannel, transcript_channel: discord.TextChannel):
        if not client.guild_ok(i.guild_id):
            return await i.response.send_message("This bot isn't enabled on this server.", ephemeral=True)
        client.store.set_settings(
            i.guild_id, staff_role_id=staff_role.id, panel_channel_id=panel_channel.id,
            report_channel_id=report_channel.id, transcript_channel_id=transcript_channel.id,
        )
        await i.response.send_message(
            f"Saved. Keep {report_channel.mention} and {transcript_channel.mention} staff-only. "
            f"Now run /ticketpanel to post the Open ticket button in {panel_channel.mention}.",
            ephemeral=True,
        )

    @tree.command(name="ticketpanel", description="Post the Open ticket panel in the ticket channel")
    @app_commands.guild_only()
    @app_commands.default_permissions(manage_guild=True)
    @app_commands.checks.has_permissions(manage_guild=True)
    async def ticketpanel(i: discord.Interaction):
        cfg = client.store.get_settings(i.guild_id) if client.guild_ok(i.guild_id) else None
        chan = i.guild.get_channel(cfg["panel_channel_id"]) if cfg and cfg["panel_channel_id"] else None
        if not isinstance(chan, discord.TextChannel):
            return await i.response.send_message("Run /setup first.", ephemeral=True)
        await chan.send(embed=panel_embed(client.settings.retention_days), view=OpenTicketView(client.settings.privacy_url))
        await i.response.send_message(f"Panel posted in {chan.mention}.", ephemeral=True)

    @tree.command(name="close", description="Staff: close this ticket and send the bug report to the developer")
    @app_commands.guild_only()
    @app_commands.describe(reason="How the ticket ended")
    @app_commands.choices(reason=[app_commands.Choice(name=v, value=k) for k, v in REASONS.items()])
    async def close(i: discord.Interaction, reason: app_commands.Choice[str]):
        if not client.guild_ok(i.guild_id):
            return await i.response.send_message("This bot isn't enabled on this server.", ephemeral=True)
        await close_ticket(i, reason.value)

    @tree.command(name="mydata", description="See what is stored about your tickets")
    async def mydata(i: discord.Interaction):
        tickets = client.store.tickets_for_user(i.user.id)
        msgs = files = 0
        for t in tickets:
            m, f = client.store.counts(t["id"])
            msgs, files = msgs + m, files + f
        if tickets:
            oldest = min((t["closed_at"] or t["created_at"]) for t in tickets)
            left = max(0, int(client.settings.retention_days - (time.time() - oldest) / 86400))
            expiry = f"The oldest expires in about {left} day(s)."
        else:
            expiry = "Nothing is stored."
        e = discord.Embed(
            title="Your stored data",
            description=f"{len(tickets)} ticket(s), {msgs} recorded message(s), {files} log file(s). {expiry}",
            colour=discord.Colour.blurple(),
        )
        await i.response.send_message(embed=e, view=DownloadView(i.user.id), ephemeral=True)

    @tree.command(name="forgetme", description="Delete all your ticket data")
    async def forgetme(i: discord.Interaction):
        n = len(client.store.tickets_for_user(i.user.id))
        e = discord.Embed(
            title="Delete your ticket data?",
            description=("This permanently deletes the transcript, logs and any bug report built from your tickets, "
                         f"including the copies posted to staff channels. ({n} ticket(s))"),
            colour=discord.Colour.red(),
        )
        await i.response.send_message(embed=e, view=ConfirmDelete(i.user.id), ephemeral=True)

    @tree.command(name="privacy", description="How this bot handles your data")
    async def privacy(i: discord.Interaction):
        s = client.settings
        await i.response.send_message(
            f"Only ticket threads are recorded, and only after you press Open ticket. The conversation, staff "
            f"messages and text log files you attach are masked for personal data, analyzed by AI to write a bug "
            f"report, and stored encrypted for {s.retention_days} days at most. They are not used to train AI "
            f"models. /mydata shows what is stored, /forgetme deletes it. Contact: {s.contact_email or 'see policy'}\n"
            f"Policy: {s.privacy_url}",
            ephemeral=True,
        )

    @tree.error
    async def on_error(i: discord.Interaction, error: app_commands.AppCommandError):
        if isinstance(error, app_commands.MissingPermissions):
            msg = "You need the Manage Server permission for that."
        else:
            log.exception("command error", exc_info=error)
            msg = "Something went wrong."
        if i.response.is_done():
            await i.followup.send(msg, ephemeral=True)
        else:
            await i.response.send_message(msg, ephemeral=True)


def main() -> None:
    logging.basicConfig(level=logging.INFO)
    settings = load_settings()
    store = Store(settings.db_path, settings.encryption_key, settings.user_hash_salt)
    client = Helper(settings, store, Summarizer(settings.gemini_api_key, settings.ai_model))
    client.run(settings.discord_token, log_handler=None)
