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
};
/** Starting points only. Every grant can be adjusted individually; none is implied by a Discord role. */
export const PRESETS: Record<string, { label: string; scoped: boolean; permissions: string[] }> = {
  founder: { label: "Founder / CEO (full access)", scoped: false, permissions: Object.keys(PERMISSIONS) },
  operations: { label: "Head of Operations", scoped: false, permissions: ["org.manage", "listings.manage", "applications.review", "applications.decide", "applications.message", "applications.export", "messages.view", "audit.view"] },
  head_of_staff: { label: "Head of Staff (grant per staff department)", scoped: true, permissions: ["listings.manage", "applications.review", "applications.decide", "applications.message", "messages.view"] },
  department_head: { label: "Department head", scoped: true, permissions: ["applications.review", "applications.decide", "applications.message", "messages.view"] },
  recruiter: { label: "Recruiter (read and note only)", scoped: true, permissions: ["applications.review"] },
};
