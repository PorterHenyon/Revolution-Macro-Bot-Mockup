import type { Metadata } from "next";
import Link from "next/link";
import { FileText, ImageIcon } from "lucide-react";
import { When } from "@/components/TicketBits";
import { EmptyState, StatusBadge } from "@/components/ui";
import { BUG_STATUS } from "@/lib/labels";
import { listBugs } from "@/lib/services/support";
import { requireTeam } from "@/lib/session";

export const metadata: Metadata = { title: "Bugs" };

export default async function Bugs({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const user = await requireTeam("support.bugs", "support.tickets");
  const done = (await searchParams).done === "1";
  const bugs = await listBugs(user.id, done);
  const tab = (on: boolean) => `rounded-full border px-3.5 py-1.5 text-sm ${on ? "border-accent bg-accent text-white" : "border-line2 text-muted hover:text-fg"}`;
  return (
    <div className="space-y-5">
      <h1 className="!text-2xl">Bugs from support</h1>
      <nav aria-label="Bug lists" className="flex gap-2"><Link className={tab(!done)} aria-current={!done ? "page" : undefined} href="/staff/bugs">To fix</Link><Link className={tab(done)} aria-current={done ? "page" : undefined} href="/staff/bugs?done=1">Finished</Link></nav>
      {bugs.length ? (
        <ul className="grid gap-3 lg:grid-cols-2">
          {bugs.map((b) => (
            <li key={b.id}>
              <Link href={`/staff/tickets/${b.number}`} className="card-link h-full">
                <span className="flex items-start justify-between gap-3"><span className="font-medium">{b.title}</span><StatusBadge tone={b.status === "fixed" ? "success" : b.status === "new" ? "accent" : "warning"}>{BUG_STATUS[b.status]}</StatusBadge></span>
                <span className="mt-2 line-clamp-3 whitespace-pre-line text-sm text-muted">{b.details}</span>
                <span className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                  <span>#{b.number}</span>{b.version && <span>{b.version}</span>}
                  <span className="flex items-center gap-1"><FileText aria-hidden className="h-3.5 w-3.5" />{b.logs} log{b.logs === 1 ? "" : "s"}</span>
                  <span className="flex items-center gap-1"><ImageIcon aria-hidden className="h-3.5 w-3.5" />{b.images} picture{b.images === 1 ? "" : "s"}</span>
                  <span>{b.assignee}</span><When at={b.updated_at} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <EmptyState title={done ? "Nothing finished yet." : "No bugs to fix."} />}
    </div>
  );
}
