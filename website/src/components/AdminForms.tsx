import { ActionForm } from "./ActionForm";
import { Area, Check, Panel, Select, Switch, Text, opts } from "./AdminFields";
import { saveAction } from "@/app/actions/admin";
import type { Department, Listing, Role } from "@/lib/queries";
import { ENGAGEMENT, PAID } from "@/lib/labels";

const STATUS = opts(["active", "planned", "inactive", "archived"]);
const two = "grid gap-4 sm:grid-cols-2";

export function RoleForm({ role, roles, departments }: { role?: Role; roles: Role[]; departments: Department[] }) {
  const r = role;
  return (
    <ActionForm action={saveAction.bind(null, "roles", r?.id ?? null)} submit={r ? "Save role" : "Create role"}>
      <div className={two}>
        <Text name="title" label="Title" value={r?.title} required />
        <Text name="slug" label="Slug" value={r?.slug} required hint="Used in the URL. Changing it breaks existing links." />
        <Select name="department_id" label="Department" value={r?.department_id} blank="Executive (no department)" options={departments.map((d) => [d.id, d.name])} />
        <Select name="reports_to_role_id" label="Reports to" value={r?.reports_to_role_id} blank="No one" options={roles.filter((x) => x.id !== r?.id).map((x) => [x.id, x.title])} />
        <Text name="reports_to_note" label="Reporting note" value={r?.reports_to_note} />
        <Select name="status" label="Status" value={r?.status ?? "planned"} options={STATUS} />
        <Select name="kind" label="Kind" value={r?.kind ?? "role"} options={[["role", "Role"], ["area", "Area of work (chart only)"]]} />
        <Select name="role_category" label="Category" value={r?.role_category ?? "staff"} options={opts(["executive", "leadership", "engineering", "administration", "moderation", "support", "community", "marketing", "staff"])} />
        <Select name="discord_role" label="Official Discord role?" value={r?.discord_role == null ? "" : r.discord_role ? "yes" : "no"} blank="Not confirmed" options={[["yes", "Yes"], ["no", "No"]]} />
        <Select name="classification" label="Engagement classification" value={r?.classification} blank="Not confirmed" options={Object.entries({ employment: "Employment", contractor: "Independent contractor", community: "Community contribution", other: "Other" })} />
        <Select name="paid_status" label="Paid status" value={r?.paid_status ?? "unspecified"} options={Object.entries(PAID)} />
        <Text name="legal_approval_reference" label="Legal approval reference" value={r?.legal_approval_reference} hint="Required for Unpaid." />
        <Text name="display_order" label="Display order" type="number" value={r?.display_order ?? 0} />
      </div>
      <div className="flex flex-wrap gap-4">
        <Check name="is_leadership" label="Leadership" value={r?.is_leadership} />
        <Check name="is_technical" label="Technical" value={r?.is_technical} />
        <Check name="is_community_facing" label="Community-facing" value={r?.is_community_facing} />
        <Check name="is_entry_level" label="Entry-level or training" value={r?.is_entry_level} />
        <Check name="public_visibility" label="Publicly visible" value={r?.public_visibility ?? false} />
      </div>
      <Area name="description" label="Overview" value={r?.description} />
      <Area name="responsibilities" label="Responsibilities" value={r?.responsibilities ?? []} rows={6} />
      <Area name="required_skills" label="Skills that help" value={r?.required_skills ?? []} />
      <Area name="preferred_skills" label="Preferred skills" value={r?.preferred_skills ?? []} />
      <Area name="authority" label="Typical authority" value={r?.authority} hint="Public. Do not describe permission levels or security controls." />
      <Area name="training" label="Training" value={r?.training} />
      <Area name="growth" label="Growth opportunities" value={r?.growth} />
      <Area name="collaborates" label="Works with" value={r?.collaborates} />
    </ActionForm>
  );
}

export function DepartmentForm({ d }: { d?: Department }) {
  return (
    <ActionForm action={saveAction.bind(null, "departments", d?.id ?? null)} submit={d ? "Save department" : "Create department"}>
      <div className={two}>
        <Text name="name" label="Name" value={d?.name} required />
        <Text name="slug" label="Slug" value={d?.slug} required />
        <Select name="status" label="Status" value={d?.status ?? "planned"} options={STATUS} />
        <Text name="display_order" label="Display order" type="number" value={d?.display_order ?? 0} />
      </div>
      <div className="flex gap-4"><Check name="public_visibility" label="Publicly visible" value={d?.public_visibility ?? false} /><Check name="staff_team" label="Part of the staff team" value={d?.staff_team} /></div>
      <Text name="summary" label="Summary" value={d?.summary} />
      <Area name="description" label="Overview" value={d?.description} />
      <Area name="why" label="Why it matters" value={d?.why} />
      <Area name="responsibilities" label="Responsibilities" value={d?.responsibilities ?? []} />
      <Area name="skills" label="Relevant skills" value={d?.skills ?? []} />
      <Area name="collaboration" label="Collaboration" value={d?.collaboration} />
      <Area name="progression" label="Career progression" value={d?.progression} />
    </ActionForm>
  );
}

export function ListingForm({ l, roles }: { l?: Listing; roles: Role[] }) {
  return (
    <ActionForm action={saveAction.bind(null, "job_listings", l?.id ?? null)} submit={l ? "Save listing" : "Create draft"}>
      <Panel title="Position">
        <div className={two}>
          <Select name="role_id" label="Role" value={l?.role_id} options={roles.filter((r) => r.kind === "role" && ["active", "planned"].includes(r.status)).map((r) => [r.id, r.title])} />
          <Text name="title" label="Job title" value={l?.title} required />
          <Text name="slug" label="Slug" value={l?.slug} required />
          <Select name="engagement_type" label="Engagement type" value={l?.engagement_type ?? "other"} options={Object.entries(ENGAGEMENT)} />
          <Select name="remote" label="Remote?" value={l?.remote == null ? "" : l.remote ? "yes" : "no"} blank="Not specified" options={[["yes", "Remote"], ["no", "Not remote"]]} />
          <Text name="location" label="Location" value={l?.location} />
          <Text name="application_deadline" label="Application deadline" type="date" value={l?.application_deadline} />
        </div>
      </Panel>
      <Panel title="Pay" hint="Published only when approved.">
        <div className={two}>
          <Select name="paid_status" label="Paid status" value={l?.paid_status ?? "unspecified"} options={Object.entries(PAID)} />
          <Text name="legal_approval_reference" label="Legal approval reference" value={l?.legal_approval_reference} hint="Required for unpaid or community contribution listings." />
          <Text name="compensation_min" label="Compensation minimum" type="number" value={l?.compensation_min} />
          <Text name="compensation_max" label="Compensation maximum" type="number" value={l?.compensation_max} />
          <Text name="compensation_currency" label="Currency" value={l?.compensation_currency ?? "USD"} />
          <Select name="compensation_period" label="Per" value={l?.compensation_period} blank="Not set" options={opts(["hour", "week", "month", "year", "project"])} />
        </div>
        <Switch name="compensation_public" label="Publish the compensation range" value={l?.compensation_public} />
      </Panel>
      <Panel title="Description">
        <Text name="summary" label="Short description" value={l?.summary} />
        <Area name="description" label="Position overview" value={l?.description} rows={5} />
        <Area name="responsibilities" label="Responsibilities" value={l?.responsibilities ?? []} />
        <Area name="requirements" label="Required qualifications" value={l?.requirements ?? []} />
        <Area name="preferred" label="Preferred qualifications" value={l?.preferred ?? []} />
        <Area name="working_arrangement" label="Working arrangement" value={l?.working_arrangement} />
        <Area name="application_process" label="Application process" value={l?.application_process} />
      </Panel>
      <Panel title="What applicants are asked for" hint="Name, email, experience, motivation and availability are always required.">
        <Switch name="ask_github" label="GitHub profile" hint="Optional for the applicant" value={l?.ask_github} />
        <Switch name="ask_portfolio" label="Portfolio links" hint="Optional for the applicant" value={l?.ask_portfolio} />
        <Area name="questions" label="Role-specific questions" value={l?.questions ?? []} hint="One per line. Do not ask for identification, financial details, passwords or other sensitive data. Work authorization questions need legal review first." />
      </Panel>
    </ActionForm>
  );
}
