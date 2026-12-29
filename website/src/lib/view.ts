import type { Department, Listing, Role } from "./queries";
import { ENGAGEMENT } from "./labels";

export const isCurrent = (r: Role) => r.status === "active" || r.status === "planned";

export function roleStatus(role: Role, listings: Listing[]) {
  const open = listings.filter((l) => l.role_id === role.id && l.accepting);
  if (open.length) return { label: "Current opening", tone: "success" as const, open };
  if (role.status === "planned") return { label: "Planned role", tone: "warning" as const, open };
  if (role.status === "inactive") return { label: "Inactive role", tone: "muted" as const, open };
  return { label: role.kind === "area" ? "Area of work" : "Active role", tone: "neutral" as const, open };
}

export function roleType(r: Role) {
  if (r.kind === "area") return "Area of work";
  const t = [r.is_leadership && "Leadership", r.is_technical && "Technical", r.is_community_facing && "Community-facing", r.is_entry_level && "Entry-level or training"].filter(Boolean);
  return t.join(", ") || "Staff";
}

export const classificationLabel = (r: Role) => (r.classification ? ENGAGEMENT[r.classification === "employment" ? "employment" : r.classification] : "Not confirmed");
export const discordLabel = (r: Role) => (r.discord_role == null ? "Not confirmed" : r.discord_role ? "Yes" : "No");
export const deptName = (departments: Department[], id: number | null) => id == null ? "Executive" : departments.find((d) => d.id === id)?.name ?? "Unlisted department";

export function relations(role: Role, roles: Role[]) {
  return {
    manager: roles.find((r) => r.id === role.reports_to_role_id) ?? null,
    reports: roles.filter((r) => r.reports_to_role_id === role.id),
    related: roles.filter((r) => r.id !== role.id && r.department_id === role.department_id && r.kind === "role").slice(0, 6),
  };
}

export function compensation(l: Listing) {
  if (!l.compensation_public || (l.compensation_min == null && l.compensation_max == null)) return null;
  const f = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: l.compensation_currency, maximumFractionDigits: 0 }).format(n);
  const range = l.compensation_min != null && l.compensation_max != null && l.compensation_min !== l.compensation_max
    ? `${f(l.compensation_min)} – ${f(l.compensation_max)}` : f((l.compensation_min ?? l.compensation_max)!);
  return `${range}${l.compensation_period ? ` per ${l.compensation_period}` : ""}`;
}

export const workplace = (l: Listing) => [l.remote === true ? "Remote" : l.remote === false ? "On site" : null, l.location].filter(Boolean).join(" · ") || "Not specified";
export const date = (d: Date | string | null) => (d ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(d)) : "—");

export const TIERS: [string, string][] = [["Owner", "#ff7f7f"], ["Executives", "#ffbf7f"], ["Team heads", "#ffdf80"], ["Senior", "#bfff7f"], ["Staff", "#7fbfff"], ["Starting out", "#c9a7ff"]];
/** Where a role sits, by responsibility rather than importance of the work. */
export function tierOf(r: Role) {
  if (r.reports_to_role_id === null) return 0;
  if (["lead-developer", "head-of-operations", "head-of-staff"].includes(r.slug)) return 1;
  if (r.is_leadership) return 2;
  if (r.slug === "admin" || r.slug.startsWith("sr-")) return 3;
  return r.is_entry_level ? 5 : 4;
}
