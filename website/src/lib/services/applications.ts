import { z } from "zod";
import { asUser, asSystem, type Tx } from "../db";
import { audit } from "../audit";
import { forbidden, UserError } from "../errors";
import { sendEmail } from "../email";
import { applicationSchema } from "../application-schema";
import { STATUSES, STATUS_LABEL, type AppStatus } from "../labels";
import { toCsv } from "../csv";

export type Application = {
  id: string; job_listing_id: number; applicant_user_id: string; name: string; email: string;
  optional_discord_username: string | null; responses: { question: string; answer: string }[];
  portfolio_links: string[]; github_url: string | null; status: AppStatus; submitted_at: Date; updated_at: Date;
  listing_title: string; listing_slug: string; department_id: number | null; department_name: string | null;
};

const SELECT = `select a.*, l.title as listing_title, l.slug as listing_slug, d.id as department_id, d.name as department_name
  from applications a join job_listings l on l.id = a.job_listing_id
  join roles r on r.id = l.role_id left join departments d on d.id = r.department_id`;

export async function submitApplication(user: { id: string; email: string; verified: boolean }, listingId: number, input: unknown) {
  if (!user.verified) throw new UserError("Confirm your email address before applying.");
  const data = applicationSchema.parse(input);
  return asUser(user.id, async (tx) => {
    const [listing] = await tx.query<{ questions: string[] }>(
      "select questions from job_listings where id = $1 and status = 'open' and (application_deadline is null or application_deadline >= current_date)", [listingId]);
    if (!listing) throw new UserError("This position is no longer accepting applications.");
    if (data.answers.length !== listing.questions.length || data.answers.some((a) => !a.trim()))
      throw new UserError("Answer every question for this role.");
    const responses = [
      { question: "Relevant experience", answer: data.experience },
      { question: "Why this role", answer: data.motivation },
      { question: "Availability", answer: data.availability },
      ...listing.questions.map((question, i) => ({ question, answer: data.answers[i] })),
    ];
    const rows = await tx.query<{ id: string }>(
      `insert into applications (job_listing_id, applicant_user_id, name, email, optional_discord_username, responses, portfolio_links, github_url)
       values ($1,$2,$3,$4,$5,$6::jsonb,$7,$8) on conflict do nothing returning id`,
      [listingId, user.id, data.name, user.email, data.discord || null, JSON.stringify(responses), data.portfolio, data.github || null]);
    if (!rows.length) throw new UserError("You already have an application for this position.");
    return rows[0].id;
  });
}

export const myApplications = (userId: string) =>
  asUser(userId, (tx) => tx.query<Application>(`${SELECT} where a.applicant_user_id = $1 order by a.submitted_at desc`, [userId]));

export async function myApplication(userId: string, id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  return asUser(userId, async (tx) => {
    const [app] = await tx.query<Application>(`${SELECT} where a.id = $1 and a.applicant_user_id = $2`, [id, userId]);
    if (!app) return null;
    return { app, messages: await messagesFor(tx, id) };
  });
}

type Message = { id: number; from_applicant: boolean; body: string; created_at: Date };
const messagesFor = (tx: Tx, id: string) =>
  tx.query<Message>("select id, from_applicant, body, created_at from application_messages where application_id = $1 order by id", [id]);

export async function withdraw(userId: string, id: string) {
  await asUser(userId, async (tx) => {
    const rows = await tx.query(
      "update applications set status = 'withdrawn', updated_at = now() where id = $1 and applicant_user_id = $2 and status not in ('withdrawn','accepted','not_selected') returning id",
      [z.uuid().parse(id), userId]);
    if (!rows.length) throw new UserError("This application cannot be withdrawn.");
  });
}

const body = z.string().trim().min(1, "Write a message.").max(4000);

export async function reply(userId: string, id: string, text: string) {
  await asUser(userId, (tx) => tx.query(
    "insert into application_messages (application_id, author_id, from_applicant, body) values ($1,$2,true,$3)",
    [z.uuid().parse(id), userId, body.parse(text)]));
}

// ---- staff side: row-level security limits every query to the reviewer's departments ----

export const reviewQueue = (actorId: string, filters: { status?: string; q?: string } = {}) =>
  asUser(actorId, (tx) => tx.query<Application>(
    `${SELECT} where a.applicant_user_id <> $1 and ($2 = '' or a.status = $2)
       and ($3 = '' or a.name ilike '%' || $3 || '%' or l.title ilike '%' || $3 || '%') order by a.submitted_at desc limit 500`,
    [actorId, filters.status ?? "", filters.q ?? ""]));

export async function reviewDetail(actorId: string, id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  return asUser(actorId, async (tx) => {
    const [app] = await tx.query<Application>(`${SELECT} where a.id = $1 and a.applicant_user_id <> $2`, [id, actorId]);
    if (!app) return null;
    const notes = await tx.query<{ id: number; private_notes: string; created_at: Date; reviewer: string | null }>(
      "select id, private_notes, created_at, user_name(reviewer_id) as reviewer from application_reviews where application_id = $1 order by id", [id]);
    const assigned = await tx.query<{ reviewer_id: string; name: string }>(
      "select reviewer_id, user_name(reviewer_id) as name from reviewer_assignments where application_id = $1", [id]);
    const [can] = await tx.query<{ decide: boolean; message: boolean }>(
      "select app_can('applications.decide', $1) as decide, app_can('applications.message', $1) as message", [app.department_id]);
    return { app, notes, assigned, can, messages: await messagesFor(tx, id) };
  });
}

export async function addNote(actorId: string, id: string, text: string) {
  await asUser(actorId, async (tx) => {
    await tx.query("insert into application_reviews (application_id, reviewer_id, private_notes) values ($1,$2,$3)",
      [z.uuid().parse(id), actorId, z.string().trim().min(1, "Write a note.").max(5000).parse(text)]);
    await audit(tx, actorId, "application.note_added", "application", id);
  });
}

export async function setStatus(actorId: string, id: string, status: string) {
  const next = z.enum(STATUSES).exclude(["withdrawn"]).parse(status);
  const app = await asUser(actorId, async (tx) => {
    const rows = await tx.query<{ email: string }>(
      "update applications set status = $2, updated_at = now() where id = $1 and applicant_user_id <> $3 and status <> 'withdrawn' returning email",
      [z.uuid().parse(id), next, actorId]);
    if (!rows.length) throw forbidden();
    await audit(tx, actorId, "application.status_changed", "application", id, { status: next });
    return rows[0];
  });
  await sendEmail(app.email, "Your application status changed", `The status of your application is now: ${STATUS_LABEL[next]}. Sign in to view it.`);
}

export async function staffMessage(actorId: string, id: string, text: string) {
  const email = await asUser(actorId, async (tx) => {
    await tx.query("insert into application_messages (application_id, author_id, from_applicant, body) values ($1,$2,false,$3)",
      [z.uuid().parse(id), actorId, body.parse(text)]);
    await audit(tx, actorId, "application.message_sent", "application", id);
    const [a] = await tx.query<{ email: string }>("select email from applications where id = $1", [id]);
    return a?.email;
  });
  if (email) await sendEmail(email, "New message about your application", "You have a new message about your application. Sign in to read it.");
}

/** Who may be assigned: people holding review permission for the application's department. */
export async function reviewerOptions(actorId: string, id: string) {
  const detail = await reviewDetail(actorId, id);
  if (!detail?.can.decide) return [];
  return asSystem((tx) => tx.query<{ id: string; name: string }>(
    `select distinct u.id, u.display_name as name from users u join user_permissions p on p.user_id = u.id
     where p.permission = 'applications.review' and (p.department_id is null or p.department_id = $1) and u.id <> $2 order by 2`,
    [detail.app.department_id, detail.app.applicant_user_id]));
}

export async function assignReviewer(actorId: string, id: string, reviewerId: string, assign: boolean) {
  if (assign && !(await reviewerOptions(actorId, id)).some((o) => o.id === reviewerId)) throw forbidden();
  await asUser(actorId, async (tx) => {
    const rows = assign
      ? await tx.query("insert into reviewer_assignments (application_id, reviewer_id) values ($1,$2) on conflict do nothing returning 1", [z.uuid().parse(id), z.uuid().parse(reviewerId)])
      : await tx.query("delete from reviewer_assignments where application_id = $1 and reviewer_id = $2 returning 1", [z.uuid().parse(id), z.uuid().parse(reviewerId)]);
    if (rows.length) await audit(tx, actorId, assign ? "application.reviewer_assigned" : "application.reviewer_removed", "application", id, { reviewerId });
  });
}

export async function exportCsv(actorId: string) {
  return asUser(actorId, async (tx) => {
    const rows = await tx.query<Application>(
      `${SELECT} where a.applicant_user_id <> $1 and app_can('applications.export', d.id) order by a.submitted_at`, [actorId]);
    const [{ allowed }] = await tx.query<{ allowed: boolean }>("select app_can_any('applications.export') as allowed");
    if (!allowed) throw forbidden();
    await audit(tx, actorId, "application.exported", "application", null, { count: rows.length });
    return toCsv(
      ["id", "position", "department", "name", "email", "discord", "status", "submitted_at"],
      rows.map((r) => [r.id, r.listing_title, r.department_name, r.name, r.email, r.optional_discord_username, r.status, new Date(r.submitted_at).toISOString()]));
  });
}
