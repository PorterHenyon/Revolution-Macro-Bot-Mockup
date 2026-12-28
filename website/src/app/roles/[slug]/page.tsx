import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BulletList, EmptyState, FAQAccordion, JobListingCard, PageHeader, ReportingRelationship, Section, StatusBadge } from "@/components/ui";
import { getFaqs, getListings, getOrg, getPeople } from "@/lib/queries";
import { classificationLabel, deptName, discordLabel, relations, roleStatus, roleType } from "@/lib/view";
import { PAID } from "@/lib/labels";

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const org = await getOrg();
  const role = org.roles.find((r) => r.slug === slug && r.kind === "role");
  return { ...org, role };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { role } = await load((await params).slug);
  return role ? { title: `${role.title} Role`, description: `${role.description} See how it works with the team and whether there is a current opening.`.slice(0, 200) } : {};
}

export default async function RolePage({ params }: Props) {
  const { role, roles, departments } = await load((await params).slug);
  if (!role) notFound();
  const [listings, faqs, people] = await Promise.all([getListings(), getFaqs(), getPeople()]);
  const status = roleStatus(role, listings);
  const { manager, reports, related } = relations(role, roles);
  const dept = departments.find((d) => d.id === role.department_id);
  const holders = people.filter((p) => p.public_role_id === role.id);
  const roleFaqs = faqs.filter((f) => f.department_id === dept?.id && dept);
  const deptLabel = deptName(departments, role.department_id);

  return (
    <>
      <PageHeader title={role.title} crumbs={[["Organization", "/organization"], [deptLabel, dept && `/departments/${dept.slug}`], [role.title]]}>
        <span className="mb-4 flex flex-wrap gap-2"><span className="badge">{deptLabel}</span><StatusBadge tone={status.tone}>{status.label}</StatusBadge></span>
        {role.description}
        {holders.map((p) => <span key={p.id} className="mt-3 block text-sm">Currently held by <strong className="text-fg">{p.display_name}</strong>{p.approved_public_bio && `. ${p.approved_public_bio}`}</span>)}
      </PageHeader>
      <div className="wrap grid gap-10 py-10 lg:grid-cols-[1fr_18rem]">
        <div className="min-w-0 space-y-10">
          <Section title="What you do"><p className="text-muted">{role.description} {role.authority && `Typical authority: ${role.authority}`}</p></Section>
          <Section title="Responsibilities"><BulletList items={role.responsibilities} /></Section>
          <Section title="Who you work with"><p className="text-muted">{role.collaborates || "Not yet defined."}</p></Section>
          <Section title="Who you report to"><ReportingRelationship manager={manager} note={role.reports_to_note} reports={reports} /></Section>
          <Section title="Skills that help">
            <BulletList items={role.required_skills} />
            {role.preferred_skills.length > 0 && <><h3 className="text-sm">Also useful</h3><BulletList items={role.preferred_skills} /></>}
          </Section>
          <Section title="Training"><p className="text-muted">{role.training || "Not yet defined."}</p></Section>
          <Section title="Growth opportunities">
            <p className="text-muted">{role.growth || "Not yet defined."}</p>
            <Link className="link text-sm" href="/careers/progression">View career pathways</Link>
          </Section>
          <Section title="Current opportunities">
            {status.open.length ? status.open.map((l) => <JobListingCard key={l.id} l={l} />)
              : <EmptyState title="There is no open listing for this role.">
                  <Link className="link" href="/careers">Explore other opportunities</Link>{dept && <> or <Link className="link" href={`/departments/${dept.slug}`}>view the department</Link></>}.
                </EmptyState>}
          </Section>
          {roleFaqs.length > 0 && <Section title="FAQ"><FAQAccordion faqs={roleFaqs} /></Section>}
        </div>
        <aside className="card h-fit space-y-4 text-sm lg:sticky lg:top-20" aria-label="Role summary">
          {([
            ["Department", dept ? <Link className="link" href={`/departments/${dept.slug}`}>{dept.name}</Link> : deptLabel],
            ["Reports to", manager?.title ?? "—"],
            ["Role type", roleType(role)],
            ["Engagement", classificationLabel(role)],
            ["Pay", PAID[role.paid_status]],
            ["Official Discord role", discordLabel(role)],
            ["Opening status", status.open.length ? "Open" : "Not currently open"],
          ] as const).map(([k, v]) => <div key={k}><p className="text-xs text-muted">{k}</p><div>{v}</div></div>)}
          {related.length > 0 && <div><p className="text-xs text-muted">Related roles</p><ul className="space-y-1">{related.map((r) => <li key={r.id}><Link className="link" href={`/roles/${r.slug}`}>{r.title}</Link></li>)}</ul></div>}
          {status.open.length ? <Link className="btn-primary w-full" href={`/careers/${status.open[0].slug}`}>Apply</Link>
            : <Link className="btn w-full" href="/careers">Explore other opportunities</Link>}
        </aside>
      </div>
    </>
  );
}
