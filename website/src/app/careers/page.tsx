import type { Metadata } from "next";
import Link from "next/link";
import { ListingExplorer } from "@/components/Explorers";
import { RecruitmentStages } from "@/components/RecruitmentStages";
import { PageHeader, Section } from "@/components/ui";
import { HIRING } from "@/lib/labels";
import { getListings, getOrg } from "@/lib/queries";

export const metadata: Metadata = { title: "Careers", description: "Current openings at Revolution Macro and how hiring works." };

export default async function Careers() {
  const [{ departments }, listings] = await Promise.all([getOrg(), getListings()]);
  return (
    <>
      <PageHeader title="Careers">We're only hiring support staff and helpers. Pay is only mentioned where a listing states it, and a person reads every application.</PageHeader>
      <div className="wrap space-y-14 py-12">
        <section id="openings" className="space-y-5">
          <h2>Open positions</h2>
          <ListingExplorer departments={departments.filter((d) => HIRING.includes(d.slug)).map((d) => d.name)} listings={listings.filter((l) => HIRING.includes(l.department_slug ?? "")).map((l) => ({ ...l, legal_approval_reference: null }))} />
        </section>
        <Section title="How hiring works"><RecruitmentStages /></Section>
        <p className="text-sm text-muted">
          More: <Link className="link" href="/careers/progression">how roles progress</Link> and <Link className="link" href="/faq">common questions</Link>.
        </p>
      </div>
    </>
  );
}
