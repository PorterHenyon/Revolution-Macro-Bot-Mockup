import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader, Section, StatusBadge } from "@/components/ui";
import { getContributions } from "@/lib/queries";

export const metadata: Metadata = { title: "Community Contributions", description: "Optional, approved ways to contribute to Revolution Macro, separate from employment and staff roles." };

const CATEGORIES: [string, string, string][] = [
  ["feedback", "Community feedback", "Share what works and what does not."], ["suggestions", "Feature suggestions", "Propose improvements."],
  ["bugs", "Bug reports", "Report faults with enough detail to reproduce them."], ["documentation", "Documentation feedback", "Point out unclear or outdated guidance."],
  ["events", "Public community events", "Take part in announced events."], ["program", "Approved contribution programs", "Programs with published terms."],
];

export default async function Contributions() {
  const items = await getContributions();
  return (
    <>
      <PageHeader eyebrow="Community contributions" title="Contribute to the community">
        There are different ways to support Revolution Macro. Some opportunities may be paid positions, while others may be optional community activities where legally appropriate and expressly approved.
      </PageHeader>
      <div className="wrap space-y-12 py-10">
        <div className="card max-w-3xl text-sm text-muted">Taking part in a community activity is not employment and does not make you staff. Moderation shifts, support shifts and development work are not offered here as unpaid activities. Positions are listed under <Link className="link text-fg" href="/careers">Careers</Link>.</div>
        <Section title="Kinds of contribution">
          <ul className="grid-cards">{CATEGORIES.map(([k, t, d]) => <li key={k} className="card"><h3>{t}</h3><p className="mt-1 text-sm text-muted">{d}</p></li>)}</ul>
        </Section>
        <Section title="Approved activities">
          {!items.length ? <EmptyState title="There are no approved contribution opportunities available at this time." /> : items.map((c) => (
            <article key={c.id} className="card space-y-3">
              <div className="flex flex-wrap items-center gap-2"><h3>{c.title}</h3><StatusBadge tone="success">Approved</StatusBadge><span className="badge">{CATEGORIES.find((x) => x[0] === c.category)?.[1]}</span></div>
              <p className="text-sm text-muted">{c.description}</p>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                {[["Eligibility", c.eligibility], ["Compensation", c.compensation], ["Time expectations", c.time_expectations || "None stated"], ["How to participate", c.instructions], ["Terms", c.terms || "See Terms of Use"]].map(([k, v]) => (
                  <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="whitespace-pre-line">{v}</dd></div>
                ))}
              </dl>
            </article>
          ))}
        </Section>
      </div>
    </>
  );
}
