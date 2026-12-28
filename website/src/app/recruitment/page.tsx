import type { Metadata } from "next";
import Link from "next/link";
import { RecruitmentStages } from "@/components/RecruitmentStages";
import { BulletList, PageHeader, Section } from "@/components/ui";

export const metadata: Metadata = { title: "Recruitment and Training", description: "The stages of applying to Revolution Macro and what onboarding and training involve." };

export default function Recruitment() {
  return (
    <>
      <PageHeader title="Recruitment and training" crumbs={[["Careers", "/careers"], ["Recruitment"]]}>What happens from reading about a role to starting it.</PageHeader>
      <div className="wrap max-w-3xl space-y-12 py-10">
        <RecruitmentStages />
        <Section title="Onboarding for accepted applicants">
          <BulletList items={["An overview of your role, department and who you report to", "Training suited to the role, including supervised tasks for trial roles", "The expectations that apply to the role", "Staff agreements, handled privately and never published here", "A named point of contact for questions"]} />
        </Section>
        <Section title="Staff expectations">
          <BulletList items={["Act within your assigned permissions", "Treat community members fairly and consistently", "Keep private information private", "Document significant actions", "Escalate what is outside your authority"]} />
          <p className="text-sm text-muted">Each role page lists its own responsibilities and training.</p>
        </Section>
        <div className="flex gap-2"><Link className="btn-primary" href="/careers#openings">See current openings</Link><Link className="btn" href="/contact">Contact</Link></div>
      </div>
    </>
  );
}
