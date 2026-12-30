export const STATUSES = ["submitted", "under_review", "info_requested", "interview", "accepted", "not_selected", "withdrawn"] as const;
export type AppStatus = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<AppStatus, string> = {
  submitted: "Submitted", under_review: "Under Review", info_requested: "Additional Information Requested",
  interview: "Interview", accepted: "Accepted", not_selected: "Not Selected", withdrawn: "Withdrawn",
};
export const ENGAGEMENT: Record<string, string> = {
  employment: "Employee", contractor: "Independent contractor", community: "Community contribution", other: "Other approved classification",
};
export const PAID: Record<string, string> = { paid: "Paid", unpaid: "Unpaid", unspecified: "Pay not specified" };
export const PERMISSIONS: Record<string, string> = {
  "org.manage": "Manage departments, roles, chart and public content",
  "listings.manage": "Create and publish job listings",
  "applications.review": "Read applications and add private notes",
  "applications.decide": "Change status and assign reviewers",
  "applications.message": "Send messages to applicants",
  "applications.export": "Export application records",
  "messages.view": "Read contact messages",
  "audit.view": "View the audit history",
  "users.manage": "Grant and remove permissions",
  "support.tickets": "Answer support tickets",
  "support.supervise": "Supervise support: assign tickets and see the team's numbers",
  "support.bugs": "Receive bugs and logs sent by support",
  "staff.manage": "Add staff, handle their contracts and see everyone's stats",
};
/** Work outside recruitment. These open the staff area, not the careers admin. */
export const TEAM_PERMISSIONS = ["support.tickets", "support.supervise", "support.bugs", "staff.manage"];
export const HIRING = ["support", "bss-helpers"];
/** The team's Google Forms. Remove a line here when that team stops taking applications. */
export const APPLY_FORMS: Record<string, { title: string; url: string; note: string }> = {
  support: { title: "Support Staff", url: "https://forms.gle/xTP7tLLQF2CzDBav6", note: "If you haven't heard back within 2 weeks, you weren't picked this time. Accepted applicants start with a trial of about 14 days." },
  "bss-helpers": { title: "BSS Helpers", url: "https://forms.gle/v7AQQ7kNyfB2yiCF6", note: "Mostly questions about hives and progression, so set aside some time. If it goes well, a Head BSS Helper messages you on Discord." },
};
/** Starting points only. Every grant can be adjusted individually; none is implied by a Discord role. */
export const PRESETS: Record<string, { label: string; scoped: boolean; permissions: string[] }> = {
  founder: { label: "Owner (full access)", scoped: false, permissions: Object.keys(PERMISSIONS) },
  operations: { label: "Head of Operations", scoped: false, permissions: ["org.manage", "listings.manage", "applications.review", "applications.decide", "applications.message", "applications.export", "messages.view", "audit.view", "support.tickets", "support.supervise", "staff.manage"] },
  staff_manager: { label: "Staff manager (tickets, onboarding and contracts)", scoped: false, permissions: ["support.tickets", "support.supervise", "staff.manage"] },
  supervisor: { label: "Support supervisor", scoped: false, permissions: ["support.tickets", "support.supervise"] },
  developer: { label: "Developer (bugs sent by support)", scoped: false, permissions: ["support.bugs"] },
  head_of_staff: { label: "Head of Staff (grant per staff department)", scoped: true, permissions: ["listings.manage", "applications.review", "applications.decide", "applications.message", "messages.view"] },
  department_head: { label: "Department head", scoped: true, permissions: ["applications.review", "applications.decide", "applications.message", "messages.view"] },
  recruiter: { label: "Recruiter (read and note only)", scoped: true, permissions: ["applications.review"] },
};
export const CATEGORIES: Record<string, string> = {
  game: "Bee Swarm question", setup: "Installing or setting up", bug: "Something is broken", account: "Pro, licence or account", other: "Something else",
};
export const BUG_STATUS = { new: "New", in_progress: "Working on it", needs_info: "Needs more info", fixed: "Fixed", wont_fix: "Won't fix" } as const;
