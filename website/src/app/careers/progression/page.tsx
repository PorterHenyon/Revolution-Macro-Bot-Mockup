import type { Metadata } from "next";
import Link from "next/link";
import { CareerPathway, type Stage } from "@/components/CareerPathway";
import { PageHeader, Section } from "@/components/ui";
import { getListings, getOrg } from "@/lib/queries";
import { pathways } from "@/lib/pathways";
import { roleStatus } from "@/lib/view";

export const metadata: Metadata = { title: "Career Progression", description: "Suggested career pathways in moderation, support, engineering and management at Revolution Macro." };

export default async function Progression() {
  const [{ roles }, listings] = await Promise.all([getOrg(), getListings()]);
  return (
    <>
      <PageHeader title="Career progression" crumbs={[["Careers", "/careers"], ["Progression"]]}>
        Suggested pathways between roles. Progression may depend on performance, experience, training, organizational needs, position availability and leadership review. It is not automatic or guaranteed.
      </PageHeader>
      <div className="wrap space-y-12 py-10">
        <dl className="grid gap-3 sm:grid-cols-3">
          {[["Suggested pathway", "A common direction of growth. This page."], ["Reporting structure", "Who you report to today. Shown on the organization chart."], ["Open positions", "What you can apply for now. Shown on Careers."]].map(([t, d]) => (
            <div key={t} className="card"><dt className="font-semibold">{t}</dt><dd className="mt-1 text-sm text-muted">{d}</dd></div>
          ))}
        </dl>
        {pathways.map((p) => {
          const stages: Stage[] = p.stages.map((slugs) => slugs.flatMap((s) => {
            const r = roles.find((x) => x.slug === s);
            if (!r) return [];
            const st = roleStatus(r, listings);
            const manager = roles.find((m) => m.id === r.reports_to_role_id);
            return [{ slug: r.slug, title: r.title, description: r.description, manager: manager?.title ?? null, status: st.label, openSlug: st.open[0]?.slug ?? null }];
          }));
          return (
            <Section key={p.id} id={p.id} title={`${p.title} pathway`}>
              <CareerPathway stages={stages} />
              <p className="text-sm text-muted">{p.note}</p>
            </Section>
          );
        })}
        <div className="flex flex-wrap gap-2"><Link className="btn" href="/organization">Organization chart</Link><Link className="btn" href="/careers#openings">Current openings</Link></div>
      </div>
    </>
  );
}
