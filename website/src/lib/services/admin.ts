import { z } from "zod";
import { asSystem, asUser, type Tx } from "../db";
import { audit } from "../audit";
import { forbidden, UserError } from "../errors";
import { PERMISSIONS, PRESETS, TEAM_PERMISSIONS } from "../labels";
import { LISTING_SELECT, type Listing } from "../queries";

// Every function takes the acting user's id and runs under row-level security.

const str = (max = 4000) => z.string().trim().max(max).default("");
const req = (max = 200) => z.string().trim().min(1, "A required field is empty.").max(max);
const lines = z.string().default("").transform((v) => v.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 40));
const bool = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
const slug = z.string().trim().regex(/^[a-z0-9-]{2,80}$/, "Slugs use lowercase letters, numbers and hyphens.");
const optInt = z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(0).max(100_000_000).nullable());
const optStr = z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : null), z.string().max(200).nullable());
const id = z.coerce.number().int().positive();
const optId = z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().positive().nullable());
const triBool = z.preprocess((v) => (v === "yes" ? true : v === "no" ? false : null), z.boolean().nullable());
const order = z.coerce.number().int().default(0);

export const roleSchema = z.object({
  title: req(), slug, department_id: optId, kind: z.enum(["role", "area"]),
  role_category: z.enum(["executive", "leadership", "engineering", "administration", "moderation", "support", "community", "marketing", "staff"]),
  is_leadership: bool, is_technical: bool, is_community_facing: bool, is_entry_level: bool,
  description: str(), responsibilities: lines, required_skills: lines, preferred_skills: lines,
  authority: str(), training: str(), growth: str(), collaborates: str(), reports_to_role_id: optId, reports_to_note: str(200),
  status: z.enum(["active", "planned", "inactive", "archived"]), discord_role: triBool,
  classification: z.preprocess((v) => v || null, z.enum(["employment", "contractor", "community", "other"]).nullable()),
  paid_status: z.enum(["paid", "unpaid", "unspecified"]), legal_approval_reference: optStr,
  public_visibility: bool, display_order: order,
});

export const departmentSchema = z.object({
  name: req(), slug, summary: str(300), description: str(), why: str(), responsibilities: lines, skills: lines,
  collaboration: str(), progression: str(), staff_team: bool, status: z.enum(["active", "planned", "inactive", "archived"]),
  public_visibility: bool, display_order: order,
});

export const listingSchema = z.object({
  role_id: id, title: req(), slug: slug.refine((s) => s !== "progression", "That slug is reserved."),
  engagement_type: z.enum(["employment", "contractor", "community", "other"]), paid_status: z.enum(["paid", "unpaid", "unspecified"]),
  compensation_min: optInt, compensation_max: optInt,
  compensation_currency: z.preprocess((v) => (String(v || "USD")).toUpperCase(), z.string().regex(/^[A-Z]{3}$/, "Use a three-letter currency code.")),
  compensation_period: z.preprocess((v) => v || null, z.enum(["hour", "week", "month", "year", "project"]).nullable()),
  compensation_public: bool, location: str(200), remote: triBool, summary: str(300), description: str(8000),
  requirements: lines, preferred: lines, responsibilities: lines, working_arrangement: str(), application_process: str(), questions: lines,
  ask_portfolio: bool, ask_github: bool,
  application_deadline: z.preprocess((v) => v || null, z.iso.date().nullable()), legal_approval_reference: optStr,
});

export const faqSchema = z.object({ question: req(300), answer: req(4000), department_id: optId, public_visibility: bool, display_order: order });
export const contributionSchema = z.object({
  title: req(), category: z.enum(["feedback", "suggestions", "bugs", "documentation", "events", "program"]),
  description: str(), eligibility: str(), compensation: str(500), time_expectations: str(500), instructions: str(), terms: str(),
  approval_status: z.enum(["draft", "approved", "retired"]), approval_reference: optStr,
});
export const personSchema = z.object({ display_name: req(80), public_role_id: optId, public_visibility: bool, approved_public_bio: str(600) });
export const pageSchema = z.object({ title: req(), body: req(20000), status: z.enum(["draft", "approved"]) });
export const settingsSchema = z.object({
  structure_status: z.enum(["proposed", "approved"]), hiring_organization_name: str(200), contact_email: z.union([z.literal(""), z.email()]).default(""),
});

// Table and column names come only from these fixed schemas, never from the request.
const TABLES = {
  roles: roleSchema, departments: departmentSchema, job_listings: listingSchema, faqs: faqSchema, contributions: contributionSchema, people: personSchema,
} as const;
export type Table = keyof typeof TABLES;

async function write(tx: Tx, table: string, rowId: number | null, data: Record<string, unknown>) {
  const cols = Object.keys(data);
  const values = cols.map((c) => data[c]);
  const rows = rowId
    ? await tx.query<{ id: number }>(`update ${table} set ${cols.map((c, i) => `${c} = $${i + 2}`).join(", ")} where id = $1 returning id`, [rowId, ...values])
    : await tx.query<{ id: number }>(`insert into ${table} (${cols.join(",")}) values (${cols.map((_, i) => `$${i + 1}`).join(",")}) returning id`, values);
  if (!rows.length) throw forbidden();
  return rows[0].id;
}

export async function save(actorId: string, table: Table, rowId: number | null, input: unknown) {
  const data = TABLES[table].parse(input) as Record<string, unknown>;
  return asUser(actorId, async (tx) => {
    const saved = await write(tx, table, rowId, data);
    await audit(tx, actorId, `${table}.${rowId ? "updated" : "created"}`, table, saved, { fields: Object.keys(data).length });
    return saved;
  });
}

export async function remove(actorId: string, table: "faqs" | "people", rowId: number) {
  await asUser(actorId, async (tx) => {
    const rows = await tx.query(`delete from ${table === "faqs" ? "faqs" : "people"} where id = $1 returning id`, [rowId]);
    if (!rows.length) throw forbidden();
    await audit(tx, actorId, `${table}.deleted`, table, rowId);
  });
}

const TRANSITIONS = { publish: "open", unpublish: "draft", close: "closed", filled: "filled", archive: "archived" } as const;

export async function transitionListing(actorId: string, listingId: number, action: string) {
  const status = TRANSITIONS[z.enum(["publish", "unpublish", "close", "filled", "archive"]).parse(action)];
  await asUser(actorId, async (tx) => {
    if (status === "open") {
      const [l] = await tx.query<Listing>(`${LISTING_SELECT} where l.id = $1`, [listingId]);
      if (!l) throw forbidden();
      if (!l.summary || !l.description || !l.responsibilities.length || !l.requirements.length)
        throw new UserError("Add a summary, description, responsibilities and requirements before publishing.");
      if (l.application_deadline && l.application_deadline < new Date().toISOString().slice(0, 10))
        throw new UserError("The application deadline has passed.");
    }
    const rows = await tx.query(
      `update job_listings set status = $2,
         published_at = case when $2 = 'open' then coalesce(published_at, now()) when $2 = 'draft' then null else coalesce(published_at, case when $2 = 'archived' then null else now() end) end
       where id = $1 returning id`, [listingId, status]);
    if (!rows.length) throw forbidden();
    await audit(tx, actorId, "job_listings.status_changed", "job_listings", listingId, { status });
  });
}

export async function savePage(actorId: string, pageSlug: string, input: unknown) {
  const p = pageSchema.parse(input);
  await asUser(actorId, async (tx) => {
    const rows = await tx.query("update pages set title=$2, body=$3, status=$4, updated_at=now() where slug=$1 returning slug", [pageSlug, p.title, p.body, p.status]);
    if (!rows.length) throw forbidden();
    await audit(tx, actorId, "pages.updated", "pages", pageSlug, { status: p.status });
  });
}

export async function saveSettings(actorId: string, input: unknown) {
  const s = settingsSchema.parse(input);
  await asUser(actorId, async (tx) => {
    for (const [key, value] of Object.entries(s))
      await tx.query("insert into settings (key, value) values ($1,$2) on conflict (key) do update set value = excluded.value", [key, value]);
    await audit(tx, actorId, "settings.updated", "settings", null, { structure_status: s.structure_status });
  });
}

// ---- permissions: user_permissions is not writable through app_rt, so check first, then use the owner connection ----

async function requireUserAdmin(actorId: string) {
  const [r] = await asUser(actorId, (tx) => tx.query<{ ok: boolean }>("select app_can('users.manage', null) as ok"));
  if (!r.ok) throw forbidden();
}

export async function listStaffAccounts(actorId: string) {
  await requireUserAdmin(actorId);
  return asSystem((tx) => tx.query<{ grant_id: number; user_id: string; email: string; name: string; mfa: boolean; permission: string; department: string | null }>(
    `select p.id as grant_id, u.id as user_id, coalesce(case when u.email like '%@discord.invalid' then '@' || s.discord end, u.email) as email, u.display_name as name, u.totp_enabled or u.discord_mfa as mfa, p.permission, d.name as department
     from user_permissions p join users u on u.id = p.user_id left join staff_profiles s on s.user_id = u.id left join departments d on d.id = p.department_id order by u.email, p.permission, d.name`));
}

export async function grantPreset(actorId: string, input: { email: string; preset: string; permission?: string; departmentId: number | null }) {
  await requireUserAdmin(actorId);
  const preset = PRESETS[input.preset];
  const permissions = preset ? preset.permissions : input.permission && input.permission in PERMISSIONS ? [input.permission] : null;
  if (!permissions) throw new UserError("Choose a preset or a permission.");
  if (preset?.scoped && !input.departmentId) throw new UserError("Choose a department for this preset.");
  const departmentId = preset && !preset.scoped ? null : input.departmentId;
  const who = input.email.trim().toLowerCase().replace(/^@/, "");
  const found = await asSystem((tx) => tx.query<{ id: string; verified: boolean }>(
    `select u.id, u.email_verified_at is not null or u.discord_id is not null as verified from users u left join staff_profiles p on p.user_id = u.id
     where u.email = $1 or (u.discord_id is not null and lower(p.discord) = $1)`, [who]));
  if (!found.length) throw new UserError("No account matches. The person needs to sign in once first.");
  if (found.length > 1) throw new UserError("More than one account matches that name. Ask them to sign in with Discord again.");
  const [target] = found;
  if (!target.verified) throw new UserError("That account has not confirmed its email address.");
  await asSystem(async (tx) => {
    for (const permission of permissions) {
      // users.manage and audit.view only make sense organisation-wide.
      const dept = ["users.manage", "audit.view", ...TEAM_PERMISSIONS].includes(permission) ? null : departmentId;
      await tx.query("insert into user_permissions (user_id, permission, department_id) values ($1,$2,$3) on conflict (user_id, permission, coalesce(department_id, 0)) do update set source = 'manual'", [target.id, permission, dept]);
    }
    await audit(tx, actorId, "permissions.granted", "user", target.id, { permissions, departmentId });
  });
}

export async function revokeGrant(actorId: string, grantId: number) {
  await requireUserAdmin(actorId);
  await asSystem(async (tx) => {
    const [g] = await tx.query<{ user_id: string; permission: string; department_id: number | null }>(
      "delete from user_permissions where id = $1 returning user_id, permission, department_id", [grantId]);
    if (!g) return;
    const [{ n }] = await tx.query<{ n: number }>("select count(*)::int as n from user_permissions where permission = 'users.manage' and department_id is null");
    if (!n) throw new UserError("At least one account must keep permission management.");
    await audit(tx, actorId, "permissions.revoked", "user", g.user_id, { permission: g.permission, departmentId: g.department_id });
  });
}

export async function listAudit(actorId: string) {
  return asUser(actorId, (tx) => tx.query<{ id: number; action: string; target_type: string; target_id: string | null; timestamp: Date; safe_metadata: unknown; actor: string | null }>(
    "select *, user_name(actor_id) as actor from audit_log order by id desc limit 300"));
}

export const listContactMessages = (actorId: string) =>
  asUser(actorId, (tx) => tx.query<{ id: number; name: string; email: string; message: string; created_at: Date; handled_at: Date | null; department: string | null }>(
    "select m.*, d.name as department from contact_messages m left join departments d on d.id = m.department_id order by (handled_at is not null), m.id desc limit 300"));

export async function markHandled(actorId: string, messageId: number) {
  await asUser(actorId, async (tx) => {
    const rows = await tx.query("update contact_messages set handled_at = now() where id = $1 returning id", [messageId]);
    if (!rows.length) throw forbidden();
    await audit(tx, actorId, "contact_messages.handled", "contact_messages", messageId);
  });
}
