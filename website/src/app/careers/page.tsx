import type { Metadata } from "next";
import Link from "next/link";
import { ListingExplorer } from "@/components/Explorers";
import { RecruitmentStages } from "@/components/RecruitmentStages";
import { DepartmentCard, FAQAccordion, PageHeader, Section } from "@/components/ui";
import { getFaqs, getListings, getOrg } from "@/lib/queries";

export const metadata: Metadata = { title: "Careers", description: "Current openings at Revolution Macro, how hiring works and how roles progress." };

export default async function Careers() {
  const [{ departments }, listings, faqs] = await Promise.all([getOrg(), getListings(), getFaqs()]);
  const general = faqs.filter((f) => !f.department_id).slice(0, 8);
  return (
    <>
      <PageHeader title="Careers at Revolution Macro">Help build, support, and improve the systems and community behind Revolution Macro. Explore current openings, learn what each department does, and understand what it takes to join the team.</PageHeader>
      <div className="wrap space-y-16 py-12">
        <Section title="Why join">
          <ul className="grid-cards">
            {[["Defined responsibility", "Each role says what it covers, who it reports to and when to escalate."], ["Real problems", "The work is maintaining software and helping the people who use it."], ["Visible structure", "Reporting lines and possible pathways are published, not informal."]].map(([t, d]) => (
              <li key={t} className="card"><h3>{t}</h3><p className="mt-2 text-sm text-muted">{d}</p></li>
            ))}
          </ul>
          <p className="text-sm text-muted">Pay, benefits and working arrangements are stated only on a listing, and only where approved.</p>
        </Section>
        <Section id="openings" title="Current openings"><ListingExplorer listings={listings.map((l) => ({ ...l, legal_approval_reference: null }))} /></Section>
        <Section title="Departments"><div className="grid-cards">{departments.map((d) => <DepartmentCard key={d.id} d={d} />)}</div></Section>
        <Section title="How hiring works"><RecruitmentStages /></Section>
        <Section title="Career progression">
          <p className="max-w-2xl text-muted">Suggested pathways show how experience in one role can lead to another. Promotions are not automatic.</p>
          <Link className="btn" href="/careers/progression">Explore pathways</Link>
        </Section>
        <Section title="Frequently asked questions"><FAQAccordion faqs={general} /><Link className="link text-sm" href="/faq">All questions</Link></Section>
      </div>
    </>
  );
}
