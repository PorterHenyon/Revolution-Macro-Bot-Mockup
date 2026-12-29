import { z } from "zod";
import { asSystem, asUser, type Tx } from "../db";
import { audit } from "../audit";
import { newToken, sha256 } from "../crypto";
import { sendEmail } from "../email";
import { siteUrl } from "../env";
import { UserError } from "../errors";
import { mask, type Upload } from "../files";
import { BUG_STATUS, CATEGORIES } from "../labels";
import { ping } from "../notify";
import { supportTeam } from "./team";

export type TicketStatus = "open" | "waiting" | "developer" | "solved";
export type Ticket = {
  id: string; number: number; name: string; email: string | null; category: string; subject: string; version: string; status: TicketStatus;
  logs_requested: boolean; assignee_id: string | null; assignee: string | null; created_at: Date; updated_at: Date; solved_at: Date | null;
};
export type Attachment = { id: string; message_id: number; kind: "image" | "log"; name: string; size: number };
export type Message = { id: number; kind: "user" | "staff" | "note" | "system"; body: string; author: string | null; created_at: Date; files: Attachment[] };
export type Bug = { id: number; ticket_id: string; title: string; details: string; status: keyof typeof BUG_STATUS; created_at: Date; updated_at: Date };

const text = (max: number, empty: string) => z.string().trim().min(1, empty).max(max, `Keep it under ${max} characters.`);
const newTicket = z.object({
  name: text(60, "Enter your Discord username."),
  category: z.enum(Object.keys(CATEGORIES) as [string, ...string[]], "Pick what it's about."),
  body: text(5000, "Tell us what's going wrong."),
  version: z.string().trim().max(60).default(""),
  email: z.union([z.literal(""), z.email("That email address doesn't look right.").max(254)]).default(""),
});

async function addMessage(tx: Tx, ticketId: string, kind: Message["kind"], body: string, files: Upload[] = [], author: string | null = null) {
  const [m] = await tx.query<{ id: number }>("insert into support_messages (ticket_id, author_id, kind, body) values ($1,$2,$3,$4) returning id", [ticketId, author, kind, body]);
  for (const f of files)
    await tx.query("insert into support_files (ticket_id, message_id, kind, name, mime, size, data) values ($1,$2,$3,$4,$5,$6,$7)", [ticketId, m.id, f.kind, f.name, f.mime, f.size, f.data]);
}

async function thread(tx: Tx, ticketId: string, notes: boolean): Promise<Message[]> {
  const messages = await tx.query<Omit<Message, "files">>(
    `select id, kind, body, created_at, user_name(author_id) as author from support_messages where ticket_id = $1 ${notes ? "" : "and kind <> 'note'"} order by id`, [ticketId]);
  const files = await tx.query<Attachment>("select id, message_id, kind, name, size from support_files where ticket_id = $1", [ticketId]);
  return messages.map((m) => ({ ...m, files: files.filter((f) => f.message_id === m.id) }));
}

// ---- the person asking for help. The secret link is their key; no account needed. ----

export async function openTicket(input: unknown, files: Upload[]) {
  const t = newTicket.parse(input);
  const token = newToken();
  const body = mask(t.body);
  const subject = body.split(/\r?\n/)[0].slice(0, 90);
  const number = await asSystem(async (tx) => {
    const [row] = await tx.query<{ id: string; number: number }>(
      "insert into support_tickets (token_hash, name, person_key, email, category, subject, version) values ($1,$2,$3,$4,$5,$6,$7) returning id, number",
      [sha256(token), t.name, sha256(t.name.replace(/^@/, "").toLowerCase()), t.email || null, t.category, subject, t.version]);
    await addMessage(tx, row.id, "user", body, files);
    return row.number;
  });
  await ping("SUPPORT_WEBHOOK_URL", `New support ticket #${number} (${CATEGORIES[t.category]})`, `/staff/tickets/${number}`);
  if (t.email) await sendEmail(t.email, `Your support ticket #${number}`, `Follow your ticket and reply here:\n${siteUrl()}/support/t/${token}\n\nKeep this link private. Anyone with it can read the ticket.`);
  return token;
}

const TICKET = "select t.*, user_name(t.assignee_id) as assignee from support_tickets t";

async function byToken(tx: Tx, token: string) {
  const [t] = await tx.query<Ticket>(`${TICKET} where t.token_hash = $1 and t.erased_at is null`, [sha256(token)]);
  return t ?? null;
}

export async function ticketForVisitor(token: string) {
  return asSystem(async (tx) => {
    const t = await byToken(tx, token);
    if (!t) return null;
    // Only what the visitor should see leaves this function.
    const { number, subject, status, logs_requested, category, name, created_at } = t;
    const messages = (await thread(tx, t.id, false)).map(({ id, kind, body, author, created_at, files }) => ({ id, kind, body, author, created_at, files }));
    return { number, subject, status, logs_requested, category, name, created_at, messages };
  });
}

export async function visitorReply(token: string, rawBody: string, files: Upload[]) {
  const body = mask(z.string().trim().max(5000).parse(rawBody));
  if (!body && !files.length) throw new UserError("Write a message or attach a file.");
  const t = await asSystem(async (tx) => {
    const t = await byToken(tx, token);
    if (!t) throw new UserError("That ticket link doesn't work.");
    const [{ n }] = await tx.query<{ n: number }>("select count(*)::int as n from support_files where ticket_id = $1", [t.id]);
    if (n + files.length > 40) throw new UserError("This ticket already has a lot of files. Ask staff before sending more.");
    await addMessage(tx, t.id, "user", body, files);
    // A reply puts the ticket back in the queue, and reopens it if it was solved.
    await tx.query(
      `update support_tickets set status = case when status = 'developer' then status else 'open' end, solved_at = null, updated_at = now(),
         logs_requested = logs_requested and not $2 where id = $1`, [t.id, files.some((f) => f.kind === "log")]);
    return t;
  });
  if (t.status === "solved") await ping("SUPPORT_WEBHOOK_URL", `Ticket #${t.number} was reopened`, `/staff/tickets/${t.number}`);
}

export async function visitorSolved(token: string) {
  await asSystem(async (tx) => {
    const t = await byToken(tx, token);
    if (!t) throw new UserError("That ticket link doesn't work.");
    if (t.status === "solved") return;
    await tx.query("update support_tickets set status = 'solved', solved_at = now(), updated_at = now(), logs_requested = false where id = $1", [t.id]);
    await addMessage(tx, t.id, "system", `${t.name} marked this as solved.`);
  });
}

type StoredFile = { name: string; mime: string; data: Uint8Array };
export async function visitorFile(token: string, fileId: string): Promise<StoredFile | null> {
  if (!z.uuid().safeParse(fileId).success) return null;
  return (await asSystem((tx) => tx.query<StoredFile>(
    `select f.name, f.mime, f.data from support_files f join support_tickets t on t.id = f.ticket_id
     join support_messages m on m.id = f.message_id where f.id = $1 and t.token_hash = $2 and t.erased_at is null and m.kind <> 'note'`, [fileId, sha256(token)])))[0] ?? null;
}

// ---- staff. Row-level security decides which tickets each person can touch. ----

export const VIEWS = { open: "Needs a reply", mine: "Mine", waiting: "Waiting on them", developer: "With developer", solved: "Solved" } as const;
export type View = keyof typeof VIEWS;
const WHERE: Record<View, string> = {
  open: "t.status = 'open'", mine: "t.assignee_id = app_uid() and t.status <> 'solved'", waiting: "t.status = 'waiting'", developer: "t.status = 'developer'", solved: "t.status = 'solved'",
};

export async function listTickets(actor: string, view: View, search = "") {
  return asUser(actor, async (tx) => {
    const [counts] = await tx.query<Record<View, number>>(
      `select ${(Object.keys(WHERE) as View[]).map((k) => `count(*) filter (where ${WHERE[k]})::int as ${k}`).join(", ")} from support_tickets t where t.erased_at is null`);
    const q = search.trim().toLowerCase().replace(/^#/, "");
    const tickets = await tx.query<Ticket>(
      `${TICKET} where t.erased_at is null and ${q ? "(strpos(lower(t.name), $1) > 0 or strpos(lower(t.subject), $1) > 0 or strpos(lower(coalesce(user_name(t.assignee_id), '')), $1) > 0 or t.number::text = $1)" : `$1 = '' and ${WHERE[view]}`}
       order by ${view === "solved" || q ? "t.updated_at desc" : "t.updated_at"} limit 100`, [q]);
    return { counts, tickets };
  });
}

export async function getTicket(actor: string, number: number) {
  return asUser(actor, async (tx) => {
    const [ticket] = await tx.query<Ticket>(`${TICKET} where t.number = $1 and t.erased_at is null`, [number]);
    if (!ticket) return null;
    const [bug] = await tx.query<Bug>("select * from bug_reports where ticket_id = $1", [ticket.id]);
    const [{ earlier }] = await tx.query<{ earlier: number }>(
      "select count(*)::int as earlier from support_tickets where person_key = (select person_key from support_tickets where id = $1) and id <> $1", [ticket.id]);
    return { ticket, bug: bug ?? null, earlier, messages: await thread(tx, ticket.id, true) };
  });
}

export async function staffFile(actor: string, fileId: string): Promise<StoredFile | null> {
  if (!z.uuid().safeParse(fileId).success) return null;
  return (await asUser(actor, (tx) => tx.query<StoredFile>("select name, mime, data from support_files where id = $1", [fileId])))[0] ?? null;
}

async function onTicket<T>(actor: string, number: number, fn: (tx: Tx, t: Ticket) => Promise<T>) {
  return asUser(actor, async (tx) => {
    const [t] = await tx.query<Ticket>(`${TICKET} where t.number = $1 and t.erased_at is null for update of t`, [number]);
    if (!t) throw new UserError("That ticket doesn't exist, or you can't open it.");
    return fn(tx, t);
  });
}

async function tellVisitor(t: Ticket, line: string) {
  if (t.email) await sendEmail(t.email, `Update on ticket #${t.number}`, `${line}\n\nOpen the ticket with the link from your first email.`);
}

export async function staffReply(actor: string, number: number, rawBody: string, opts: { note?: boolean; logs?: boolean; files?: Upload[] } = {}) {
  const body = text(5000, "Write a message first.").parse(rawBody);
  const t = await onTicket(actor, number, async (tx, t) => {
    await addMessage(tx, t.id, opts.note ? "note" : "staff", body, opts.files, actor);
    if (opts.note) return t;
    // The first person to answer takes the ticket.
    await tx.query(
      `update support_tickets set status = case when status = 'developer' then status else 'waiting' end, solved_at = null, updated_at = now(),
         assignee_id = coalesce(assignee_id, $2), logs_requested = logs_requested or $3 where id = $1`, [t.id, actor, !!opts.logs]);
    return t;
  });
  if (!opts.note) await tellVisitor(t, opts.logs ? "Support asked for your log file." : "Support replied to your ticket.");
}

export async function takeTicket(actor: string, number: number) {
  await onTicket(actor, number, (tx, t) => tx.query("update support_tickets set assignee_id = $2 where id = $1", [t.id, t.assignee_id === actor ? null : actor]));
}

/** Supervisors hand a ticket to someone. Solved tickets stay with whoever solved them, so the numbers can't be moved around. */
export async function assignTicket(actor: string, number: number, userId: string) {
  const target = (await supportTeam(actor)).find((p) => p.user_id === userId);
  if (!target) throw new UserError("Choose someone who answers tickets.");
  await onTicket(actor, number, async (tx, t) => {
    if (t.status === "solved") throw new UserError("This ticket is already solved.");
    await tx.query("update support_tickets set assignee_id = $2 where id = $1", [t.id, userId]);
    await addMessage(tx, t.id, "note", `Assigned to ${target.name}.`, [], actor);
    await audit(tx, actor, "ticket.assigned", "ticket", t.number, { to: userId });
  });
}

export async function solveTicket(actor: string, number: number) {
  const t = await onTicket(actor, number, async (tx, t) => {
    if (t.status === "solved") return null;
    await tx.query("update support_tickets set status = 'solved', solved_at = now(), updated_at = now(), logs_requested = false, assignee_id = coalesce(assignee_id, $2) where id = $1", [t.id, actor]);
    await addMessage(tx, t.id, "system", "Marked as solved. Reply here if it comes back.", [], actor);
    await audit(tx, actor, "ticket.solved", "ticket", t.number);
    return t;
  });
  if (t) await tellVisitor(t, "Support marked your ticket as solved. Reply on the ticket if it comes back.");
}

export async function sendToDeveloper(actor: string, number: number, input: { title: string; details: string }) {
  const title = text(140, "Give the bug a short title.").parse(input.title);
  const details = text(5000, "Describe the bug.").parse(input.details);
  await onTicket(actor, number, async (tx, t) => {
    await tx.query(
      `insert into bug_reports (ticket_id, title, details, created_by) values ($1,$2,$3,$4)
       on conflict (ticket_id) do update set title = excluded.title, details = excluded.details, status = 'new', updated_at = now()`, [t.id, title, details, actor]);
    await tx.query("update support_tickets set status = 'developer', solved_at = null, updated_at = now(), assignee_id = coalesce(assignee_id, $2) where id = $1", [t.id, actor]);
    await addMessage(tx, t.id, "system", "Sent to the developer. We'll post here when there's news.", [], actor);
    await audit(tx, actor, "ticket.sent_to_developer", "ticket", t.number);
  });
  await ping("BUGS_WEBHOOK_URL", `Bug from support ticket #${number}`, `/staff/tickets/${number}`);
}

export async function listBugs(actor: string, done: boolean) {
  return asUser(actor, (tx) => tx.query<Bug & { number: number; name: string; version: string; logs: number; images: number; assignee: string | null }>(
    `select b.*, t.number, t.name, t.version, user_name(t.assignee_id) as assignee,
       (select count(*)::int from support_files f where f.ticket_id = t.id and f.kind = 'log') as logs,
       (select count(*)::int from support_files f where f.ticket_id = t.id and f.kind = 'image') as images
     from bug_reports b join support_tickets t on t.id = b.ticket_id
     where t.erased_at is null and (b.status in ('fixed','wont_fix')) = $1 order by b.updated_at desc limit 100`, [done]));
}

/** Developer's answer. Anything but "working on it" hands the ticket back to support with the comment as a private note. */
export async function updateBug(actor: string, number: number, rawStatus: string, rawNote: string) {
  const status = z.enum(Object.keys(BUG_STATUS) as [Bug["status"], ...Bug["status"][]]).parse(rawStatus);
  const note = z.string().trim().max(5000).parse(rawNote);
  if (status === "needs_info" && !note) throw new UserError("Say what you need from support.");
  await onTicket(actor, number, async (tx, t) => {
    const rows = await tx.query("update bug_reports set status = $2, updated_at = now() where ticket_id = $1 returning id", [t.id, status]);
    if (!rows.length) throw new UserError("This ticket hasn't been sent to the developer.");
    await addMessage(tx, t.id, "note", `Developer: ${BUG_STATUS[status]}${note ? `\n${note}` : ""}`, [], actor);
    const back = ["needs_info", "fixed", "wont_fix"].includes(status);
    await tx.query("update support_tickets set status = $2, updated_at = now(), solved_at = null where id = $1", [t.id, back ? "open" : "developer"]);
    await audit(tx, actor, "bug.updated", "ticket", t.number, { status });
  });
  if (["needs_info", "fixed", "wont_fix"].includes(status)) await ping("SUPPORT_WEBHOOK_URL", `Developer updated ticket #${number}: ${BUG_STATUS[status]}`, `/staff/tickets/${number}`);
}

/** Removes what people wrote and sent, a while after a ticket is solved. The bare row stays so staff totals stay right. */
export async function eraseOldTickets(days: number) {
  return asSystem(async (tx) => {
    const rows = await tx.query<{ id: string }>(
      `update support_tickets set erased_at = now(), name = 'deleted', email = null, subject = '', version = '', token_hash = 'erased:' || id
       where erased_at is null and status = 'solved' and solved_at < now() - make_interval(days => $1) returning id`, [days]);
    const ids = rows.map((r) => r.id);
    if (ids.length) {
      await tx.query("delete from support_messages where ticket_id = any($1::uuid[])", [ids]); // files go with them
      await tx.query("delete from bug_reports where ticket_id = any($1::uuid[])", [ids]);
    }
    return ids.length;
  });
}
