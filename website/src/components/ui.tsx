import Link from "next/link";
import { DeptIcon } from "./dept";
import type { Department, Faq, Listing, Role } from "@/lib/queries";
import { ENGAGEMENT, PAID } from "@/lib/labels";
import { compensation, date, workplace } from "@/lib/view";

export type Tone = "success" | "warning" | "neutral" | "muted" | "accent";
const DOT: Record<Tone, string> = { success: "bg-ok", warning: "bg-warn", neutral: "bg-fg", muted: "bg-line2", accent: "bg-accent" };

/** The label always carries the meaning; the dot is decoration. */
export function StatusBadge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className="badge"><span aria-hidden className={`h-1.5 w-1.5 rounded-full ${DOT[tone]}`} />{children}</span>;
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-line2 p-8 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-2 text-sm text-muted">{children}</div>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, children, crumbs, wide }: { eyebrow?: string; title: string; children?: React.ReactNode; crumbs?: [string, string?][]; wide?: boolean }) {
  return (
    <div className="border-b border-line">
      <div className={`wrap py-10 sm:py-14 ${wide ? "max-w-7xl" : ""}`}>
        {crumbs && (
          <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
            <ol className="flex flex-wrap gap-2">
              {crumbs.map(([label, href], i) => (
                <li key={label} className="flex gap-2">
                  {i > 0 && <span aria-hidden>/</span>}
                  {href ? <Link href={href} className="hover:text-fg">{label}</Link> : <span aria-current="page">{label}</span>}
                </li>
              ))}
            </ol>
          </nav>
        )}
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h1>{title}</h1>
        {children && <div className="lede mt-4">{children}</div>}
      </div>
    </div>
  );
}

export function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return <section id={id} className="space-y-4"><h2>{title}</h2>{children}</section>;
}

export function BulletList({ items, empty = "Not yet defined." }: { items: string[]; empty?: string }) {
  return items.length ? <ul className="prose-list">{items.map((i) => <li key={i}>{i}</li>)}</ul> : <p className="text-muted">{empty}</p>;
}

export function DepartmentCard({ d }: { d: Department }) {
  return (
    <Link href={`/departments/${d.slug}`} className="card-link text-center">
      <DeptIcon slug={d.slug} size="h-11 w-11" />
      <h3 className="mt-3">{d.name}</h3>
      <p className="mt-2 text-sm text-muted">{d.summary}</p>
      {d.status === "planned" && <span className="mt-3 inline-block"><StatusBadge tone="warning">Planned</StatusBadge></span>}
    </Link>
  );
}

export function RoleCard({ role, dept, status }: { role: Role; dept: string; status: { label: string; tone: Tone } }) {
  return (
    <Link href={`/roles/${role.slug}`} className="card-link">
      <p className="eyebrow">{dept}</p>
      <h3 className="mt-2">{role.title}</h3>
      <p className="mt-2 mb-3 line-clamp-2 text-sm text-muted">{role.description}</p>
      <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
    </Link>
  );
}

export function ReportingRelationship({ manager, note, reports }: { manager: Role | null; note?: string; reports: Role[] }) {
  return (
    <dl className="space-y-3 text-sm">
      <div>
        <dt className="text-muted">Reports to</dt>
        <dd>{manager ? <Link className="link" href={`/roles/${manager.slug}`}>{manager.title}</Link> : "No one (top of the structure)"}{note ? ` ${note}` : ""}</dd>
      </div>
      {reports.length > 0 && (
        <div>
          <dt className="text-muted">Direct reports</dt>
          <dd className="flex flex-wrap gap-x-3">{reports.map((r) => r.kind === "area" ? <span key={r.id}>{r.title}</span> : <Link key={r.id} className="link" href={`/roles/${r.slug}`}>{r.title}</Link>)}</dd>
        </div>
      )}
    </dl>
  );
}

export function JobListingCard({ l }: { l: Listing }) {
  const pay = compensation(l);
  return (
    <article className="card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3>{l.title}</h3>
          <StatusBadge tone={l.accepting ? "success" : "muted"}>{l.accepting ? "Open" : l.status === "filled" ? "Filled" : "Closed"}</StatusBadge>
        </div>
        <p className="text-sm text-muted">{l.summary}</p>
        <p className="text-xs text-muted">
          {[l.department_name ?? "Executive", ENGAGEMENT[l.engagement_type], PAID[l.paid_status], workplace(l), pay, `Posted ${date(l.published_at)}`].filter(Boolean).join(" · ")}
        </p>
      </div>
      <Link href={`/careers/${l.slug}`} className="btn shrink-0">{l.accepting ? "Apply now" : "View position"}<span aria-hidden>→</span><span className="sr-only">: {l.title}</span></Link>
    </article>
  );
}

export function FAQAccordion({ faqs }: { faqs: Faq[] }) {
  return (
    <div className="divide-y divide-line rounded-md border border-line">
      {faqs.map((f) => (
        <details key={f.id} id={`faq-${f.id}`} className="group bg-surface">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 font-medium">
            {f.question}<span aria-hidden className="text-muted group-open:rotate-45">+</span>
          </summary>
          <p className="px-4 pb-4 text-sm leading-relaxed text-muted">{f.answer}</p>
        </details>
      ))}
    </div>
  );
}

export function Timeline({ stages }: { stages: [string, string][] }) {
  return (
    <ol className="relative space-y-6 border-l border-line2 pl-6">
      {stages.map(([title, text], i) => (
        <li key={title} className="relative">
          <span aria-hidden className="absolute -left-[2.1rem] flex h-5 w-5 items-center justify-center rounded-full border border-line2 bg-bg font-mono text-[10px]">{i + 1}</span>
          <h3>{title}</h3>
          <p className="mt-1 max-w-2xl text-sm text-muted">{text}</p>
        </li>
      ))}
    </ol>
  );
}
