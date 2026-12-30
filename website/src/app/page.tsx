import Link from "next/link";
import { DeptIcon, deptColor } from "@/components/dept";
import { RecruitmentStages } from "@/components/RecruitmentStages";
import { BulletList, EmptyState, JobListingCard, StatusBadge } from "@/components/ui";
import { APPLY_FORMS, HIRING } from "@/lib/labels";
import { getListings, getOrg } from "@/lib/queries";

export default async function Recruitment() {
  const [{ departments }, listings] = await Promise.all([getOrg(), getListings()]);
  const open = listings.filter((l) => l.accepting && HIRING.includes(l.department_slug ?? ""));
  const teams = HIRING.flatMap((slug) => departments.filter((d) => d.slug === slug));

  const forms = teams.filter((d) => APPLY_FORMS[d.slug]);

  return (
    <div className="wrap space-y-16 py-14 sm:py-20">
      <section>
        <h1 className="!text-4xl sm:!text-5xl">Recruitment</h1>
        <p className="lede mt-4">Join the Revolution Macro team. We&apos;re looking for support staff and Bee Swarm helpers.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a className="btn-primary" href="#openings">See open positions</a>
          <a className="btn" href="#process">How it works</a>
        </div>
      </section>

      <section id="openings" className="scroll-mt-20">
        <h2 className="mb-4">Open positions</h2>
        {forms.length + open.length ? (
          <div className="space-y-3">
            {forms.map((d) => (
              <article key={d.id} className="card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2"><h3>{APPLY_FORMS[d.slug].title}</h3><StatusBadge tone="success">Open</StatusBadge></div>
                  <p className="text-sm text-muted">{APPLY_FORMS[d.slug].note}</p>
                </div>
                <a href={APPLY_FORMS[d.slug].url} target="_blank" rel="noopener noreferrer" className="btn-primary shrink-0">Apply now<span aria-hidden>↗</span><span className="sr-only">: {APPLY_FORMS[d.slug].title} (Google Form, opens in a new tab)</span></a>
              </article>
            ))}
            {open.map((l) => <JobListingCard key={l.id} l={l} />)}
            {forms.length > 0 && <p className="text-sm text-muted">Applications are Google Forms. You don&apos;t need an account on this site, but have your Discord username and user ID ready.</p>}
          </div>
        ) : <EmptyState title="Nothing is open right now.">New positions are posted here. Read what each team does below so you&apos;re ready.</EmptyState>}
      </section>

      <section>
        <h2 className="mb-4">What you&apos;d be doing</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {teams.map((d) => (
            <div key={d.id} className="card border-t-[3px] sm:p-7" style={{ borderTopColor: deptColor(d.slug) }}>
              <DeptIcon slug={d.slug} size="h-12 w-12" />
              <h3 className="mt-4 !text-xl">{d.name}</h3>
              <p className="mb-4 mt-2 text-muted">{d.summary}</p>
              <p className="mb-1 text-sm font-medium">It helps if you have</p>
              <div className="text-sm"><BulletList items={d.skills} /></div>
            </div>
          ))}
        </div>
      </section>

      <section id="process" className="scroll-mt-20">
        <h2 className="mb-6">How it works</h2>
        <RecruitmentStages />
        <p className="mt-6 text-sm text-muted">More in the <Link className="link" href="/faq">common questions</Link>.</p>
      </section>

      <section className="card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div>
          <h2 className="!text-xl">Just need BSS help?</h2>
          <p className="mt-1 text-muted">Ask about Bee Swarm or the macro. You don&apos;t need an account.</p>
        </div>
        <Link className="btn shrink-0" href="/support">Get BSS help</Link>
      </section>
    </div>
  );
}
