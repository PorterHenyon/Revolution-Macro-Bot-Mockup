import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { BulletList, PageHeader, Section, StatusBadge } from "@/components/ui";
import { getListing, getOrg, type Listing } from "@/lib/queries";
import { compensation, date, workplace } from "@/lib/view";
import { ENGAGEMENT, PAID } from "@/lib/labels";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = await getListing((await params).slug);
  return l ? { title: `${l.title} Position`, description: l.summary } : {};
}

/** Emitted only for a genuine open, paid job with every required field and a configured hiring organization. */
function jobPosting(l: Listing, organization?: string) {
  if (!organization || !l.accepting || !["employment", "contractor"].includes(l.engagement_type) || l.paid_status !== "paid" || (!l.remote && !l.location)) return null;
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return JSON.stringify({
    "@context": "https://schema.org", "@type": "JobPosting", title: l.title,
    description: `<p>${esc(l.description)}</p><ul>${[...l.responsibilities, ...l.requirements].map((r) => `<li>${esc(r)}</li>`).join("")}</ul>`,
    datePosted: l.published_at && new Date(l.published_at).toISOString().slice(0, 10),
    ...(l.application_deadline && { validThrough: `${l.application_deadline}T23:59:59Z` }),
    employmentType: l.engagement_type === "contractor" ? "CONTRACTOR" : "OTHER",
    hiringOrganization: { "@type": "Organization", name: organization },
    ...(l.remote ? { jobLocationType: "TELECOMMUTE", ...(l.location && { applicantLocationRequirements: { "@type": "Country", name: l.location } }) }
      : { jobLocation: { "@type": "Place", address: l.location } }),
  }).replace(/</g, "\\u003c");
}

export default async function ListingPage({ params }: Props) {
  const l = await getListing((await params).slug);
  if (!l) notFound();
  const { settings } = await getOrg();
  const ld = jobPosting(l, settings.hiring_organization_name);
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const facts: [string, React.ReactNode][] = [
    ["Department", l.department_slug ? <Link className="link" href={`/departments/${l.department_slug}`}>{l.department_name}</Link> : "Executive"],
    ["Role", <Link key="r" className="link" href={`/roles/${l.role_slug}`}>{l.role_title}</Link>],
    ["Reports to", l.manager_title ?? "—"],
    ["Engagement", ENGAGEMENT[l.engagement_type]],
    ["Pay status", PAID[l.paid_status]],
    ["Compensation", compensation(l) ?? "Not published"],
    ["Location", workplace(l)],
    ["Posted", date(l.published_at)],
    ["Apply by", l.application_deadline ? date(l.application_deadline) : "No deadline listed"],
  ];
  return (
    <>
      {ld && <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: ld }} />}
      <PageHeader title={l.title} crumbs={[["Careers", "/careers"], [l.title]]}>
        <span className="mb-4 block"><StatusBadge tone={l.accepting ? "success" : "muted"}>{l.accepting ? "Open" : "Closed to applications"}</StatusBadge></span>
        {l.summary}
      </PageHeader>
      <div className="wrap grid gap-10 py-10 lg:grid-cols-[1fr_18rem]">
        <div className="min-w-0 space-y-10">
          <Section title="Position overview"><p className="whitespace-pre-line text-muted">{l.description}</p></Section>
          <Section title="Responsibilities"><BulletList items={l.responsibilities} /></Section>
          <Section title="Required qualifications"><BulletList items={l.requirements} /></Section>
          {l.preferred.length > 0 && <Section title="Preferred qualifications"><BulletList items={l.preferred} /></Section>}
          <Section title="Working arrangement"><p className="whitespace-pre-line text-muted">{l.working_arrangement || "Not specified."}</p></Section>
          <Section title="Application process">
            <p className="whitespace-pre-line text-muted">{l.application_process || "Applications are reviewed by authorized leadership. See how recruitment works."}</p>
            <Link className="link text-sm" href="/recruitment">How recruitment works</Link>
          </Section>
          {l.accepting && <Link className="btn-primary" href={`/careers/${l.slug}/apply`}>Apply</Link>}
        </div>
        <aside aria-label="Position summary" className="card h-fit space-y-3 text-sm lg:sticky lg:top-20">
          {facts.map(([k, v]) => <div key={k}><p className="text-xs text-muted">{k}</p><div>{v}</div></div>)}
          {l.accepting ? <Link className="btn-primary w-full" href={`/careers/${l.slug}/apply`}>Apply</Link> : <Link className="btn w-full" href="/careers">Explore other opportunities</Link>}
        </aside>
      </div>
    </>
  );
}
