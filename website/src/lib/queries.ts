// Public reads. They run as an anonymous visitor, so row-level security decides what is visible.
import { asUser } from "./db";

export type Department = {
  id: number; name: string; slug: string; summary: string; description: string; why: string; responsibilities: string[];
  skills: string[]; collaboration: string; progression: string; staff_team: boolean; status: string; public_visibility: boolean; display_order: number;
};
export type Role = {
  id: number; title: string; slug: string; department_id: number | null; kind: "role" | "area"; role_category: string;
  is_leadership: boolean; is_technical: boolean; is_community_facing: boolean; is_entry_level: boolean;
  description: string; responsibilities: string[]; required_skills: string[]; preferred_skills: string[];
  authority: string; training: string; growth: string; collaborates: string; reports_to_role_id: number | null; reports_to_note: string;
  status: "active" | "planned" | "inactive" | "archived"; discord_role: boolean | null; classification: string | null;
  paid_status: string; legal_approval_reference: string | null; public_visibility: boolean; display_order: number;
};
export type Listing = {
  id: number; role_id: number; title: string; slug: string; engagement_type: string; paid_status: string;
  compensation_min: number | null; compensation_max: number | null; compensation_currency: string; compensation_period: string | null; compensation_public: boolean;
  location: string; remote: boolean | null; summary: string; description: string; requirements: string[]; preferred: string[]; responsibilities: string[];
  working_arrangement: string; application_process: string; questions: string[]; ask_portfolio: boolean; ask_github: boolean;
  application_deadline: string | null; status: "draft" | "open" | "closed" | "filled" | "archived"; published_at: Date | null;
  legal_approval_reference: string | null;
  role_title: string; role_slug: string; department_name: string | null; department_slug: string | null; manager_title: string | null;
  /** status is open and the deadline has not passed */
  accepting: boolean;
};

export const LISTING_SELECT = `select l.*, to_char(l.application_deadline, 'YYYY-MM-DD') as application_deadline,
    r.title as role_title, r.slug as role_slug, d.name as department_name, d.slug as department_slug, m.title as manager_title,
    (l.status = 'open' and (l.application_deadline is null or l.application_deadline >= current_date)) as accepting
  from job_listings l join roles r on r.id = l.role_id
  left join departments d on d.id = r.department_id left join roles m on m.id = r.reports_to_role_id`;

export function getOrg() {
  return asUser(null, async (tx) => ({
    departments: await tx.query<Department>("select * from departments order by display_order, id"),
    roles: await tx.query<Role>("select * from roles order by display_order, id"),
    settings: Object.fromEntries((await tx.query<{ key: string; value: string }>("select key, value from settings")).map((s) => [s.key, s.value])),
  }));
}

export const getListings = () =>
  asUser(null, (tx) => tx.query<Listing>(`${LISTING_SELECT} where l.status in ('open','closed','filled') order by l.published_at desc`));

export async function getListing(slug: string) {
  return (await asUser(null, (tx) => tx.query<Listing>(`${LISTING_SELECT} where l.slug = $1 and l.status in ('open','closed','filled')`, [slug])))[0] ?? null;
}

export type Faq = { id: number; question: string; answer: string; department_id: number | null; public_visibility: boolean; display_order: number };
export const getFaqs = () => asUser(null, (tx) => tx.query<Faq>("select * from faqs order by display_order, id"));

export type Contribution = {
  id: number; title: string; category: string; description: string; eligibility: string; compensation: string; time_expectations: string;
  instructions: string; terms: string; approval_status: string; approval_reference: string | null;
};
export const getContributions = () =>
  asUser(null, (tx) => tx.query<Contribution>("select * from contributions where approval_status = 'approved' order by id"));

export type Person = { id: number; display_name: string; public_role_id: number | null; public_visibility: boolean; approved_public_bio: string; optional_public_avatar: string | null };
export const getPeople = () => asUser(null, (tx) => tx.query<Person>("select * from people order by id"));

export async function getPage(slug: string) {
  return (await asUser(null, (tx) => tx.query<{ slug: string; title: string; body: string; status: string }>("select * from pages where slug = $1", [slug])))[0] ?? null;
}
