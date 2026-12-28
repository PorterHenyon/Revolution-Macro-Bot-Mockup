import Link from "next/link";
import { Briefcase, Clock, Inbox, Users } from "lucide-react";
import { AreaChart, Donut } from "@/components/Charts";
import { AdminDataTable } from "@/components/AdminDataTable";
import { StatusBadge } from "@/components/ui";
import { reviewQueue } from "@/lib/services/applications";
import { listContactMessages } from "@/lib/services/admin";
import { hasPermission, requireStaff } from "@/lib/session";
import { PERMISSIONS, STATUS_LABEL } from "@/lib/labels";
import { emailConfigured } from "@/lib/email";
import { getListings, getOrg } from "@/lib/queries";
import { outcomes, weekly } from "@/lib/stats";
import { date } from "@/lib/view";

export default async function AdminHome() {
  const user = await requireStaff();
  const canRead = hasPermission(user, "messages.view");
  const [queue, { departments, settings }, listings, messages] = await Promise.all([reviewQueue(user.id), getOrg(), getListings(), canRead ? listContactMessages(user.id) : []]);
  const waiting = queue.filter((a) => a.status === "submitted" || a.status === "under_review");
  const unread = messages.filter((m) => !m.handled_at);
  const todo = [
    !emailConfigured() && "Email delivery is not configured: verification, reset and applicant messages are not sent.",
    !process.env.DATABASE_URL && "Using the local embedded database. Set DATABASE_URL before production.",
    settings.structure_status !== "approved" && "The organization structure is still labelled “Proposed”.",
  ].filter(Boolean) as string[];
  const tiles = [
    { label: "Open positions", value: listings.filter((l) => l.accepting).length, href: "/careers", Icon: Briefcase },
    { label: "Applications", value: queue.length, href: "/admin/careers/applications", Icon: Users },
    { label: "Awaiting review", value: waiting.length, href: "/admin/careers/applications", Icon: Clock },
    ...(canRead ? [{ label: "Unhandled messages", value: unread.length, href: "/admin/careers/messages", Icon: Inbox }] : []),
  ];
  return (
    <div className="space-y-4">
      <h1 className="!text-2xl">Dashboard</h1>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map(({ label, value, href, Icon }) => (
          <Link key={label} href={href} className="card-link">
            <p className="flex items-center justify-between text-sm text-muted">{label}<Icon aria-hidden className="h-4 w-4" /></p>
            <p className="mt-2 text-3xl font-semibold">{value}</p>
          </Link>
        ))}
      </div>
      <div className="grid gap-3 xl:grid-cols-[2fr_1fr]">
        <div className="card"><AreaChart title="Applications per week" data={weekly(queue.map((a) => a.submitted_at))} /></div>
        <div className="card"><Donut title="Outcomes" data={outcomes(queue.map((a) => a.status))} /></div>
      </div>
      <div className="grid items-start gap-3 xl:grid-cols-[2fr_1fr]">
        <section className="card space-y-3">
          <h2 className="!text-base">Applications awaiting review</h2>
          <AdminDataTable caption="Applications awaiting review" empty="Nothing is waiting." head={["Applicant", "Position", "Status", "Submitted"]}
            rows={waiting.slice(0, 6).map((a) => ({ key: a.id, cells: [<Link key="n" className="link" href={`/admin/careers/applications/${a.id}`}>{a.name}</Link>, a.listing_title, <StatusBadge key="s">{STATUS_LABEL[a.status]}</StatusBadge>, date(a.submitted_at)] }))} />
        </section>
        <div className="space-y-3">
          {canRead && (
            <section className="card space-y-2">
              <h2 className="!text-base">Recent messages</h2>
              {!unread.length && <p className="text-sm text-muted">No unhandled messages.</p>}
              {unread.slice(0, 4).map((m) => <Link key={m.id} href="/admin/careers/messages" className="block border-b border-line pb-2 text-sm"><span className="block">{m.name}</span><span className="line-clamp-1 text-muted">{m.message}</span></Link>)}
            </section>
          )}
          {todo.length > 0 && <section className="card"><h2 className="!text-base">Needs attention</h2><ul className="prose-list mt-2 text-sm">{todo.map((t) => <li key={t}>{t}</li>)}</ul></section>}
        </div>
      </div>
      <details className="card">
        <summary className="cursor-pointer text-sm font-medium">Your permissions</summary>
        <ul className="prose-list mt-3 text-sm">
          {user.permissions.map((p, i) => <li key={i}>{PERMISSIONS[p.permission]} ({p.department_id ? departments.find((d) => d.id === p.department_id)?.name ?? "one department" : "all departments"})</li>)}
        </ul>
      </details>
    </div>
  );
}
