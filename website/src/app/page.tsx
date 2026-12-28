import Link from "next/link";
import { DepartmentCard, EmptyState, JobListingCard, StatusBadge } from "@/components/ui";
import { getListings, getOrg } from "@/lib/queries";

const PLACES: [string, string, [string, string][]][] = [
  ["Build", "Develop and test the software.", [["Engineering", "/departments/engineering"], ["Junior Developer", "/roles/junior-developer"]]],
  ["Lead", "Coordinate people and departments.", [["Operations", "/departments/operations"], ["Staff Management", "/departments/staff"]]],
  ["Protect", "Keep the community fair and the server secure.", [["Moderation", "/departments/moderation"], ["Administration", "/departments/administration"]]],
  ["Support", "Help users solve problems.", [["Support", "/departments/support"], ["BSS Helpers", "/departments/bss-helpers"]]],
  ["Create", "Produce content and present the project.", [["Marketing", "/departments/marketing"], ["Video Editor", "/roles/video-editor"]]],
  ["Contribute", "Share feedback and report bugs.", [["Community contributions", "/community-contributions"], ["Community", "/departments/community"]]],
];

export default async function Home() {
  const [{ departments, roles, settings }, listings] = await Promise.all([getOrg(), getListings()]);
  const open = listings.filter((l) => l.accepting);
  const title = (slug: string) => roles.find((r) => r.slug === slug);
  const under = (slug: string) => roles.filter((r) => r.reports_to_role_id === title(slug)?.id && r.kind === "role");
  const node = (slug: string) => {
    const r = title(slug);
    return r ? <Link href={`/roles/${r.slug}`} className="block rounded-md border border-line2 bg-surface px-3 py-2 text-sm hover:border-fg/50">{r.title}{r.status === "planned" && <span className="ml-2 text-xs text-muted">Planned</span>}</Link> : null;
  };

  return (
    <>
      <section className="hero border-b border-line">
        <div className="wrap py-20 text-center sm:py-28">
          <p className="eyebrow">The people behind Revolution Macro</p>
          <h1 className="mx-auto mt-6 max-w-3xl !text-4xl sm:!text-6xl">Built by a team. Driven by the <span className="gradient-text">community.</span></h1>
          <p className="lede mx-auto mt-6">Explore the people, departments, and opportunities behind Revolution Macro. Learn how our organization operates, what each role contributes, and where you could fit into the future of the project.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link className="btn-primary" href="/careers">Explore Careers</Link>
            <Link className="btn" href="/organization">Meet the Organization</Link>
          </div>
        </div>
      </section>

      <div className="wrap space-y-20 py-16">
        <section>
          <p className="eyebrow">What we do</p>
          <h2 className="mt-2 mb-5">Work is divided by function</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {departments.filter((d) => d.slug !== "administration").map((d) => <DepartmentCard key={d.id} d={d} />)}
          </div>
        </section>

        <section>
          <p className="eyebrow">How the organization works</p>
          <div className="mt-2 mb-5 flex flex-wrap items-center gap-3">
            <h2>Two branches under the Founder / CEO</h2>
            <StatusBadge tone={settings.structure_status === "approved" ? "success" : "warning"}>{settings.structure_status === "approved" ? "Approved structure" : "Proposed structure"}</StatusBadge>
          </div>
          <div className="card space-y-4 !bg-bg2">
            <div className="mx-auto max-w-xs text-center">{node("founder-ceo")}</div>
            <div className="grid gap-4 md:grid-cols-[1fr_3fr]">
              <div className="space-y-2 border-t-2 border-line2 pt-3">
                <p className="eyebrow">Engineering &amp; Product</p>
                {node("lead-developer")}
              </div>
              <div className="space-y-2 border-t-2 border-accent pt-3">
                <p className="eyebrow">Operations</p>
                {node("head-of-operations")}
                <div className="grid gap-2 sm:grid-cols-3">{under("head-of-operations").map((r) => <div key={r.id}>{node(r.slug)}</div>)}</div>
                <p className="pt-2 text-xs text-muted">The Head of Staff coordinates:</p>
                <div className="grid gap-2 sm:grid-cols-4">
                  {[["Administration", "administration"], ["Moderation", "moderation"], ["Support", "support"], ["BSS Helpers", "bss-helpers"]].map(([n, s]) => (
                    <Link key={s} href={`/departments/${s}`} className="rounded-md border border-line px-3 py-2 text-sm text-muted hover:text-fg">{n}</Link>
                  ))}
                </div>
              </div>
            </div>
            <Link className="link text-sm" href="/organization">Open the interactive chart</Link>
          </div>
        </section>

        <section>
          <p className="eyebrow">Find your place</p>
          <h2 className="mt-2 mb-5">Start from the kind of work</h2>
          <div className="grid-cards">
            {PLACES.map(([name, text, links]) => (
              <div key={name} className="card">
                <h3>{name}</h3>
                <p className="mt-1 text-sm text-muted">{text}</p>
                <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">{links.map(([l, h]) => <li key={h}><Link className="link" href={h}>{l}</Link></li>)}</ul>
              </div>
            ))}
          </div>
        </section>

        <section>
          <p className="eyebrow">Current opportunities</p>
          <h2 className="mt-2 mb-5">Open positions</h2>
          {open.length ? <div className="space-y-3">{open.slice(0, 5).map((l) => <JobListingCard key={l.id} l={l} />)}<Link className="link text-sm" href="/careers">All openings</Link></div>
            : <EmptyState title="No positions are currently open.">You can still explore our departments and learn how to prepare for future opportunities.</EmptyState>}
        </section>
      </div>
    </>
  );
}
