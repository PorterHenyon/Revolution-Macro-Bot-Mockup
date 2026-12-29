import { z } from "zod";
import { randomBytes } from "node:crypto";
import { asSystem, asUser, type Tx } from "../db";
import { audit } from "../audit";
import { hashPassword } from "../crypto";
import { sendEmail } from "../email";
import { siteUrl } from "../env";
import { forbidden, UserError } from "../errors";
import type { Upload } from "../files";
import { emailSchema, issueToken } from "./accounts";

export type Stats = { helped: number; solved: number; month: number; open: number };
export type Profile = {
  user_id: string; name: string; email: string; discord: string; role_id: number | null; position: string | null; status: "onboarding" | "active" | "left";
  guide_read_at: Date | null; activated_at: Date | null; created_at: Date; mfa: boolean; joined: boolean; linked: boolean; removed_at: Date | null;
};
export type Doc = { id: string; kind: "to_sign" | "signed"; title: string; mime: string; size: number; status: "submitted" | "approved" | "rejected"; created_at: Date };

// users is not readable by the request role, so these joins run as the owner after an explicit check.
const PROFILE = `select p.*, u.display_name as name, u.email, u.totp_enabled or u.discord_mfa as mfa, u.email_verified_at is not null or u.discord_id is not null as joined, u.discord_id is not null as linked, r.title as position
  from staff_profiles p join users u on u.id = p.user_id left join roles r on r.id = p.role_id`;
const DOC = "id, kind, title, mime, size, status, created_at";

// What each staff role opens. Everyone not listed gets the portal and their own page, nothing else.
const SUPERVISE = ["support.tickets", "support.supervise"];
const SUPPORT: Record<string, string[]> = {
  "support-staff": ["support.tickets"], "bss-helper": ["support.tickets"], "sr-support-staff": SUPERVISE, "head-support-staff": SUPERVISE, "head-bss-helper": SUPERVISE,
};
const LEADERS: Record<string, string[]> = {
  "founder-ceo": [...SUPERVISE, "support.bugs", "staff.manage"], "lead-developer": ["support.bugs"],
  "head-of-operations": [...SUPERVISE, "staff.manage"], "head-of-staff": [...SUPERVISE, "staff.manage"],
};

/** Replaces the permissions that come from someone's staff role. Leaders get theirs at once; support staff after onboarding. */
export async function grantRoleAccess(tx: Tx, userId: string) {
  const roles = await tx.query<{ slug: string }>("select r.slug from staff_profiles p join roles r on r.id = p.role_id or r.id = any(p.held_role_ids) where p.user_id = $1 and p.status <> 'left'", [userId]);
  if (roles.some((r) => r.slug in LEADERS)) await tx.query("update staff_profiles set status = 'active', activated_at = coalesce(activated_at, now()) where user_id = $1 and status = 'onboarding'", [userId]);
  const [p] = await tx.query<{ active: boolean }>("select status = 'active' as active from staff_profiles where user_id = $1", [userId]);
  const wanted = new Set(roles.flatMap((r) => LEADERS[r.slug] ?? (p?.active ? SUPPORT[r.slug] ?? [] : [])));
  await tx.query("delete from user_permissions where user_id = $1 and source = 'role'", [userId]);
  for (const permission of wanted) await tx.query("insert into user_permissions (user_id, permission, source) values ($1,$2,'role') on conflict do nothing", [userId, permission]);
}

async function requireManager(tx: Tx, actor: string) {
  const [ok] = await tx.query("select 1 from user_permissions where user_id = $1 and permission = 'staff.manage' and department_id is null", [actor]);
  if (!ok) throw forbidden();
}

/** A person counts once however many tickets they open. */
const STATS = `select t.assignee_id as user_id, count(distinct t.person_key) filter (where t.status = 'solved')::int as helped, count(*) filter (where t.status = 'solved')::int as solved,
    count(*) filter (where t.status = 'solved' and t.solved_at >= date_trunc('month', now()))::int as month, count(*) filter (where t.status <> 'solved')::int as open
  from support_tickets t where t.assignee_id is not null`;
const NONE: Stats = { helped: 0, solved: 0, month: 0, open: 0 };

export async function myStats(userId: string): Promise<Stats> {
  return (await asSystem((tx) => tx.query<Stats>(`${STATS} and t.assignee_id = $1 group by 1`, [userId])))[0] ?? NONE;
}

export async function myProfile(userId: string): Promise<Profile | null> {
  return (await asSystem((tx) => tx.query<Profile>(`${PROFILE} where p.user_id = $1 and p.status <> 'left'`, [userId])))[0] ?? null;
}

export async function documentsOf(actor: string, userId: string) {
  return asUser(actor, (tx) => tx.query<Doc>(`select ${DOC} from staff_documents where user_id = $1 order by created_at desc`, [userId]));
}

/** `others` is false for a manager who has not turned on two-step sign-in: they can still open their own. */
export async function openDocument(actor: string, id: string, others: boolean) {
  if (!z.uuid().safeParse(id).success) return null;
  return asUser(actor, async (tx) => {
    const [d] = await tx.query<{ name: string; mime: string; data: Uint8Array; user_id: string }>("select title as name, mime, data, user_id from staff_documents where id = $1 and (user_id = $2 or $3)", [id, actor, others]);
    if (!d) return null;
    if (d.user_id !== actor) await audit(tx, actor, "document.opened", "document", id, { owner: d.user_id });
    const ext = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" }[d.mime] ?? "bin";
    return { ...d, name: `${d.name}.${ext}` };
  });
}

// ---- the staff member's own steps ----

export async function saveDetails(userId: string, input: { name: string; discord: string }) {
  const v = z.object({ name: z.string().trim().min(1, "Enter your name.").max(80), discord: z.string().trim().min(2, "Enter your Discord username.").max(60) }).parse(input);
  await asSystem(async (tx) => {
    const rows = await tx.query("update staff_profiles p set discord = case when u.discord_id is null then $2 else p.discord end from users u where u.id = p.user_id and p.user_id = $1 and p.status <> 'left' returning 1", [userId, v.discord]);
    if (!rows.length) throw forbidden();
    await tx.query("update users set display_name = $2 where id = $1", [userId, v.name]);
  });
}
export async function markGuideRead(userId: string) {
  await asSystem((tx) => tx.query("update staff_profiles set guide_read_at = coalesce(guide_read_at, now()) where user_id = $1 and status <> 'left'", [userId]));
}
export async function uploadSigned(userId: string, file: Upload) {
  await asSystem(async (tx) => {
    const [p] = await tx.query("select 1 from staff_profiles where user_id = $1 and status <> 'left'", [userId]);
    if (!p) throw forbidden();
    const [{ n }] = await tx.query<{ n: number }>("select count(*)::int as n from staff_documents where user_id = $1 and kind = 'signed'", [userId]);
    if (n >= 20) throw new UserError("You already have 20 files here. Ask your manager to clear some.");
    await insertDoc(tx, userId, userId, "signed", "Signed contract", file);
    await audit(tx, userId, "document.signed_uploaded", "user", userId);
  });
}

async function insertDoc(tx: Tx, userId: string, by: string, kind: Doc["kind"], title: string, f: Upload) {
  await tx.query("insert into staff_documents (user_id, uploaded_by, kind, title, mime, size, data) values ($1,$2,$3,$4,$5,$6,$7)", [userId, by, kind, title, f.mime, f.size, f.data]);
}

// ---- supervisors: names, positions and numbers only, never emails or contracts ----

export type Helper = { user_id: string; name: string; position: string | null; stats: Stats };
export async function supportTeam(actor: string): Promise<Helper[]> {
  return asSystem(async (tx) => {
    const [ok] = await tx.query("select 1 from user_permissions where user_id = $1 and permission = 'support.supervise'", [actor]);
    if (!ok) throw forbidden();
    const people = await tx.query<Omit<Helper, "stats">>(
      `select u.id as user_id, u.display_name as name, r.title as position from users u left join staff_profiles p on p.user_id = u.id left join roles r on r.id = p.role_id
       where exists (select 1 from user_permissions x where x.user_id = u.id and x.permission = 'support.tickets') and coalesce(p.status, 'active') = 'active' order by u.display_name`);
    const stats = await tx.query<Stats & { user_id: string }>(`${STATS} group by 1`);
    return people.map((p) => ({ ...p, stats: stats.find((s) => s.user_id === p.user_id) ?? NONE }));
  });
}

// ---- management ----

const manage = <T>(actor: string, fn: (tx: Tx) => Promise<T>) => asSystem(async (tx) => { await requireManager(tx, actor); return fn(tx); });

export async function listTeam(actor: string) {
  return manage(actor, async (tx) => {
    const people = await tx.query<Profile & { to_check: number }>(
      `select x.*, (select count(*)::int from staff_documents d where d.user_id = x.user_id and d.kind = 'signed' and d.status = 'submitted') as to_check
       from (${PROFILE}) x order by (x.status = 'left'), x.status desc, x.name`);
    const stats = await tx.query<Stats & { user_id: string }>(`${STATS} group by 1`);
    return people.map((p) => ({ ...p, stats: stats.find((s) => s.user_id === p.user_id) ?? NONE }));
  });
}

export async function getMember(actor: string, userId: string) {
  if (!z.uuid().safeParse(userId).success) return null;
  const profile = await manage(actor, async (tx) => (await tx.query<Profile>(`${PROFILE} where p.user_id = $1`, [userId]))[0] ?? null);
  return profile && { profile, documents: await documentsOf(actor, userId), stats: await myStats(userId) };
}

/**
 * Adds someone to the team. Returns a set-up link only for accounts nobody has confirmed yet.
 * A confirmed account keeps its own password, so a manager can never use this to get into it.
 */
export async function addMember(actor: string, input: { name: string; email: string; roleId: number }) {
  const email = emailSchema.parse(input.email);
  const name = z.string().trim().min(1, "Enter their name.").max(80).parse(input.name);
  const roleId = z.number("Choose a position.").int().positive("Choose a position.").parse(input.roleId);
  const hash = await hashPassword(randomBytes(32).toString("base64url")); // unusable until they choose their own
  const { id, fresh } = await manage(actor, async (tx) => {
    const [found] = await tx.query<{ id: string; confirmed: boolean }>("select id, email_verified_at is not null as confirmed from users where email = $1", [email]);
    let id = found?.id;
    if (!found) [{ id }] = await tx.query<{ id: string }>("insert into users (email, password_hash, display_name) values ($1,$2,$3) returning id", [email, hash, name]);
    else if (!found.confirmed) {
      // Someone else may have registered this address first; lock them out.
      await tx.query("update users set password_hash = $2, display_name = $3 where id = $1", [id, hash, name]);
      await tx.query("delete from sessions where user_id = $1", [id]);
    }
    const [existing] = await tx.query<{ status: string }>("select status from staff_profiles where user_id = $1", [id]);
    if (existing && existing.status !== "left") throw new UserError("That person is already on the team.");
    await tx.query(
      `insert into staff_profiles (user_id, role_id) values ($1,$2)
       on conflict (user_id) do update set role_id = excluded.role_id, status = 'onboarding', activated_at = null, removed_at = null`, [id, roleId]);
    await audit(tx, actor, "staff.added", "user", id!, { roleId });
    return { id: id!, fresh: !found?.confirmed };
  });
  if (!fresh) {
    await sendEmail(email, "You've been added to the Revolution Macro team", `Sign in with your existing account to get started: ${siteUrl()}/staff`);
    return { id, link: null };
  }
  return { id, link: await invite(id, email) };
}

async function invite(id: string, email: string) {
  const link = `${siteUrl()}/reset-password?invite=1&token=${await issueToken(id, "reset", 72)}`;
  await sendEmail(email, "Set up your Revolution Macro staff account", `Choose a password within three days: ${link}`);
  return link;
}

export async function newInvite(actor: string, userId: string) {
  const u = await manage(actor, async (tx) => (await tx.query<{ email: string }>(
    "select u.email from users u join staff_profiles p on p.user_id = u.id where u.id = $1 and u.email_verified_at is null and p.status <> 'left'", [userId]))[0]);
  if (!u) throw new UserError("They already set up their account. They can use Forgot password.");
  return invite(userId, u.email);
}

export async function addContract(actor: string, userId: string, title: string, file: Upload) {
  const t = z.string().trim().min(1, "Name the document.").max(120).parse(title);
  await manage(actor, async (tx) => {
    await insertDoc(tx, userId, actor, "to_sign", t, file);
    await audit(tx, actor, "document.added", "user", userId);
  });
}
export async function reviewDocument(actor: string, id: string, approve: boolean) {
  await manage(actor, async (tx) => {
    const [d] = await tx.query<{ user_id: string }>("select user_id from staff_documents where id = $1 and kind = 'signed'", [id]);
    if (!d) throw new UserError("That document no longer exists.");
    if (d.user_id === actor) throw new UserError("Someone else has to approve your own contract.");
    await tx.query("update staff_documents set status = $2 where id = $1", [id, approve ? "approved" : "rejected"]);
    await audit(tx, actor, approve ? "document.approved" : "document.rejected", "document", id);
  });
}
export async function removeDocument(actor: string, id: string) {
  await manage(actor, async (tx) => {
    await tx.query("delete from staff_documents where id = $1", [id]);
    await audit(tx, actor, "document.removed", "document", id);
  });
}
export async function setPosition(actor: string, userId: string, roleId: number) {
  await manage(actor, async (tx) => {
    const rows = await tx.query("update staff_profiles set role_id = $2 where user_id = $1 and not exists (select 1 from users u where u.id = $1 and u.discord_id is not null) returning 1",
      [userId, z.number().int().positive("Choose a position.").parse(roleId)]);
    if (!rows.length) throw new UserError("Their position comes from their Discord role. Change it in the server.");
    await grantRoleAccess(tx, userId);
    await audit(tx, actor, "staff.position", "user", userId, { roleId });
  });
}

/** Finishing onboarding is what lets someone open tickets. */
export async function activate(actor: string, userId: string) {
  await manage(actor, async (tx) => {
    const [p] = await tx.query<{ ready: boolean; guide: boolean }>(
      `select exists (select 1 from staff_documents d where d.user_id = p.user_id and d.kind = 'signed' and d.status = 'approved') as ready, guide_read_at is not null as guide
       from staff_profiles p where p.user_id = $1 and p.status = 'onboarding'`, [userId]);
    if (!p) throw new UserError("They aren't in onboarding.");
    if (!p.ready) throw new UserError("Approve their signed contract first.");
    if (!p.guide) throw new UserError("They haven't read the support guide yet.");
    await tx.query("update staff_profiles set status = 'active', activated_at = now() where user_id = $1", [userId]);
    await grantRoleAccess(tx, userId);
    await audit(tx, actor, "staff.activated", "user", userId);
  });
}

export async function removeMember(actor: string, userId: string) {
  if (actor === userId) throw new UserError("You can't remove yourself.");
  await manage(actor, async (tx) => {
    const [boss] = await tx.query("select 1 from user_permissions where user_id = $1 and permission = 'users.manage'", [userId]);
    if (boss) throw new UserError("They manage permissions. Remove that first under Admin, Permissions.");
    await tx.query("update staff_profiles set status = 'left', removed_at = now(), held_role_ids = '{}' where user_id = $1", [userId]);
    await tx.query("delete from user_permissions where user_id = $1", [userId]);
    await tx.query("delete from sessions where user_id = $1", [userId]);
    // Their unfinished tickets go back in the queue; solved ones still count as theirs.
    await tx.query("update support_tickets set assignee_id = null where assignee_id = $1 and status <> 'solved'", [userId]);
    await audit(tx, actor, "staff.removed", "user", userId);
  });
}

/** Undoes a removal. They come back the next time they sign in with a staff role. */
export async function letBackIn(actor: string, userId: string) {
  await manage(actor, async (tx) => {
    await tx.query("update staff_profiles set removed_at = null where user_id = $1", [userId]);
    await audit(tx, actor, "staff.let_back_in", "user", userId);
  });
}
