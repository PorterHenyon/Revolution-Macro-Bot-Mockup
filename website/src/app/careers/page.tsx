import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardCheck, GraduationCap, KeyRound, Lock, Network, Route, Target, UserCheck } from "lucide-react";
import { ListingExplorer } from "@/components/Explorers";
import { RecruitmentStages } from "@/components/RecruitmentStages";
import { DepartmentCard, FAQAccordion, PageHeader, Section } from "@/components/ui";
import { getFaqs, getListings, getOrg } from "@/lib/queries";

export const metadata: Metadata = { title: "Careers", description: "Current openings at Revolution Macro, how hiring works and how roles progress." };

// Statements about how the organization is set up. These are not employment benefits.
const EXPECT = [
  [Target, "Defined role", "Each role says what it covers and when to escalate."],
  [Network, "Clear reporting", "You know who you report to and who reports to you."],
  [GraduationCap, "Training", "Onboarding and training suited to the role."],
  [ClipboardCheck, "Review and feedback", "Trial roles include supervised tasks and feedback."],
  [Route, "Visible pathways", "Possible next steps are published, not informal."],
  [UserCheck, "Human decisions", "People review applications, not an automated AI score."],
  [KeyRound, "Scoped access", "Permissions match the tasks you are assigned."],
  [Lock, "Private records", "Agreements and staff records are never published."],
] as const;

export default async function Careers() {
  const [{ departments }, listings, faqs] = await Promise.all([getOrg(), getListings(), getFaqs()]);
  const general = faqs.filter((f) => !f.department_id).slice(0, 8);
  return (
    <>
      <section className="hero border-b border-line">
        <div className="wrap py-20 text-center sm:py-24">
          <h1 className="mx-auto max-w-3xl !text-4xl sm:!text-5xl">Careers at <span className="gradient-text">Revolution Macro</span></h1>
          <p className="lede mx-auto mt-5">Help build, support, and improve the systems and community behind Revolution Macro. Explore current openings, learn what each department does, and understand what it takes to join the team.</p>
          <a className="btn-primary mt-8" href="#openings">View openings</a>
        </div>
      </section>
      <div className="wrap space-y-20 py-16">
        <section className="space-y-6">
          <div className="text-center"><h2>Why join</h2><p className="mt-2 text-sm text-muted">What you can expect. Pay and benefits are stated only on a listing, and only where approved.</p></div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {EXPECT.map(([Icon, t, d]) => (
              <li key={t} className="card text-center">
                <Icon aria-hidden className="mx-auto h-6 w-6 text-accent-hi" />
                <h3 className="mt-3 !text-sm">{t}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{d}</p>
              </li>
            ))}
          </ul>
        </section>
        <section id="openings" className="space-y-6">
          <div className="text-center"><p className="eyebrow">Work with us</p><h2 className="mt-2 !text-3xl">Open positions</h2></div>
          <ListingExplorer departments={departments.filter((d) => d.status === "active").map((d) => d.name)} listings={listings.map((l) => ({ ...l, legal_approval_reference: null }))} />
        </section>
        <Section title="Departments"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{departments.map((d) => <DepartmentCard key={d.id} d={d} />)}</div></Section>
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
