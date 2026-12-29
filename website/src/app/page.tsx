import Link from "next/link";
import { DeptIcon, deptColor } from "@/components/dept";
import { JobListingCard } from "@/components/ui";
import { HIRING } from "@/lib/labels";
import { getListings, getOrg } from "@/lib/queries";

export default async function Home() {
  const [{ departments }, listings] = await Promise.all([getOrg(), getListings()]);
  const open = listings.filter((l) => l.accepting && HIRING.includes(l.department_slug ?? ""));
  const teams = HIRING.flatMap((slug) => departments.filter((d) => d.slug === slug));

  return (
    <div className="wrap space-y-14 py-14 sm:py-20">
      <section>
        <h1 className="!text-4xl sm:!text-5xl">Work on Revolution Macro</h1>
        <p className="lede mt-4">Join the people who help players every day, or get help with the macro yourself.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link className="btn-primary" href="/support">Get help</Link>
          <Link className="btn" href="/careers">Open positions</Link>
          <Link className="btn" href="/organization">Team chart</Link>
        </div>
      </section>

      <section>
        <h2 className="mb-4">Teams you can join</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {teams.map((d) => (
            <Link key={d.id} href={`/departments/${d.slug}`} className="card-link border-t-[3px] sm:p-7" style={{ borderTopColor: deptColor(d.slug) }}>
              <DeptIcon slug={d.slug} size="h-12 w-12" />
              <h3 className="mt-4 !text-xl">{d.name}</h3>
              <p className="mt-2 text-muted">{d.summary}</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4">Open positions</h2>
        {open.length ? <div className="space-y-3">{open.map((l) => <JobListingCard key={l.id} l={l} />)}</div>
          : <p className="text-muted">Nothing is open right now. Check back later.</p>}
      </section>
    </div>
  );
}
