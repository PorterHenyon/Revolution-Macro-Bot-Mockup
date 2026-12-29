import type { Metadata } from "next";
import Link from "next/link";
import { TICKET_STATUS } from "@/components/StaffBits";
import { AutoRefresh, CopyButton, When } from "@/components/TicketBits";
import { EmptyState, StatusBadge } from "@/components/ui";
import { siteUrl } from "@/lib/env";
import { CATEGORIES } from "@/lib/labels";
import { listTickets, VIEWS, type View } from "@/lib/services/support";
import { requireTeam } from "@/lib/session";

export const metadata: Metadata = { title: "Tickets" };

export default async function Tickets({ searchParams }: { searchParams: Promise<{ view?: string; q?: string }> }) {
  const user = await requireTeam("support.tickets");
  const { view: raw, q = "" } = await searchParams;
  const view: View = raw && raw in VIEWS ? (raw as View) : "open";
  const { counts, tickets } = await listTickets(user.id, view, q.slice(0, 80));
  return (
    <div className="space-y-5">
      <AutoRefresh seconds={30} />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="!text-2xl">Tickets</h1>
        <div className="flex flex-wrap gap-2">
          <CopyButton text={`${siteUrl()}/help`} label="Copy help link for Discord" />
          <form className="flex gap-2"><label className="sr-only" htmlFor="q">Search tickets</label><input id="q" name="q" type="search" className="input !py-1.5" placeholder="Name, subject, staff or number" defaultValue={q} /><button className="btn btn-sm">Search</button></form>
        </div>
      </header>
      <nav aria-label="Ticket lists" className="flex flex-wrap gap-2">
        {(Object.keys(VIEWS) as View[]).map((k) => (
          <Link key={k} href={`/staff/tickets?view=${k}`} aria-current={!q && k === view ? "page" : undefined}
            className={`rounded-full border px-3.5 py-1.5 text-sm ${!q && k === view ? "border-accent bg-accent text-white" : "border-line2 text-muted hover:text-fg"}`}>{VIEWS[k]} <span className="opacity-80">{counts[k]}</span></Link>
        ))}
      </nav>
      {tickets.length ? (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {tickets.map((t) => (
            <li key={t.id}>
              <Link href={`/staff/tickets/${t.number}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-[#151a23]">
                <span className="w-12 text-sm text-muted">#{t.number}</span>
                <span className="min-w-0 flex-1 basis-60"><span className="block truncate font-medium">{t.subject}</span><span className="text-xs text-muted">{t.name} · {CATEGORIES[t.category]}{t.assignee ? ` · ${t.assignee}` : " · not taken"}</span></span>
                <StatusBadge tone={TICKET_STATUS[t.status][0]}>{TICKET_STATUS[t.status][1]}</StatusBadge>
                <span className="text-xs text-muted sm:w-32 sm:text-right"><When at={t.updated_at} /></span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <EmptyState title={q ? "No tickets match." : view === "open" ? "Nobody is waiting. Nice." : "Nothing here."} />}
    </div>
  );
}
