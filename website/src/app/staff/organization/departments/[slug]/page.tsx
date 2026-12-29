import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BulletList, EmptyState, FAQAccordion, JobListingCard, PageHeader, RoleCard, Section, StatusBadge } from "@/components/ui";
import { getFaqs, getListings, getOrg } from "@/lib/queries";
import { roleStatus } from "@/lib/view";
import { requireTeam } from "@/lib/session";

type Props = { params: Promise<{ slug: string }> };

export const metadata: Metadata = { title: "Department" };

export default async function DepartmentPage({ params }: Props) {
  await requireTeam();
  const { slug } = await params;
  const { departments, roles } = await getOrg();
  const dept = departments.find((d) => d.slug === slug);
  if (!dept) notFound();
  const [listings, faqs] = await Promise.all([getListings(), getFaqs()]);
  // Staff Management also oversees the staff departments beneath it.
  const mine = roles.filter((r) => r.department_id === dept.id && r.kind === "role");
  const open = listings.filter((l) => l.accepting && l.department_slug === dept.slug);
  const deptFaqs = faqs.filter((f) => f.department_id === dept.id);
  const lines = mine.map((r) => ({ role: r, manager: roles.find((m) => m.id === r.reports_to_role_id), reports: roles.filter((x) => x.reports_to_role_id === r.id) }));

  return (
    <>
      <PageHeader title={dept.name} crumbs={[["Departments", "/staff/organization/departments"], [dept.name]]}>
        {dept.status === "planned" && <span className="mb-4 block"><StatusBadge tone="warning">Planned department</StatusBadge></span>}
        {dept.description}
      </PageHeader>
      <div className="wrap max-w-4xl space-y-10 py-10">
        <Section title="Why it matters"><p className="text-muted">{dept.why}</p></Section>
        <Section title="Main responsibilities"><BulletList items={dept.responsibilities} /></Section>
        <Section title="Roles">
          {mine.length ? <div className="grid gap-3 sm:grid-cols-2">{mine.map((r) => <RoleCard key={r.id} role={r} dept={dept.name} status={roleStatus(r, listings)} />)}</div>
            : <EmptyState title="No public roles are listed for this department." />}
        </Section>
        <Section title="Reporting relationships">
          <div className="overflow-x-auto rounded-md border border-line">
            <table className="table">
              <thead><tr><th scope="col">Role</th><th scope="col">Reports to</th><th scope="col">Direct reports</th></tr></thead>
              <tbody>{lines.map(({ role, manager, reports }) => (
                <tr key={role.id}><td>{role.title}</td><td className="text-muted">{manager?.title ?? "—"}</td><td className="text-muted">{reports.map((r) => r.title).join(", ") || "—"}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <Link className="link text-sm" href="/staff/organization">See the full organization chart</Link>
        </Section>
        <Section title="Relevant skills"><BulletList items={dept.skills} /></Section>
        <Section title="Working with other departments"><p className="text-muted">{dept.collaboration}</p></Section>
        <Section title="Career progression">
          <p className="text-muted">{dept.progression}</p>
          <Link className="link text-sm" href="/staff/organization/progression">View career pathways</Link>
        </Section>
        <Section title="Current opportunities">
          {open.length ? open.map((l) => <JobListingCard key={l.id} l={l} />) : <EmptyState title="No positions are currently open." />}
        </Section>
        {deptFaqs.length > 0 && <Section title="Questions about this department"><FAQAccordion faqs={deptFaqs} /></Section>}
        <div className="flex flex-wrap gap-2">
          <Link className="btn-primary" href="/staff/organization/roles">Explore roles</Link>
          <Link className="btn" href={`/contact?department=${dept.id}`}>Contact this department</Link>
        </div>
      </div>
    </>
  );
}
