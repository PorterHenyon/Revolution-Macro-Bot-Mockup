import { Download } from "lucide-react";
import { fileSize } from "@/lib/files";
import type { Doc, Stats } from "@/lib/services/team";
import type { TicketStatus } from "@/lib/services/support";
import { date } from "@/lib/view";
import { StatusBadge, type Tone } from "./ui";

export const TICKET_STATUS: Record<TicketStatus, [Tone, string]> = {
  open: ["accent", "Needs a reply"], waiting: ["muted", "Waiting on them"], developer: ["warning", "With developer"], solved: ["success", "Solved"],
};

export function StatTiles({ stats }: { stats: Stats }) {
  const tiles: [string, number][] = [["People helped", stats.helped], ["Tickets solved", stats.solved], ["Solved this month", stats.month], ["Open now", stats.open]];
  return (
    <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {tiles.map(([label, n], i) => <div key={label} className={`card flex flex-col-reverse justify-end ${i === 0 ? "!border-accent/60 !bg-accent/15" : ""}`}><dt className="text-sm text-muted">{label}</dt><dd className="text-3xl font-semibold">{n}</dd></div>)}
    </dl>
  );
}

const DOC: Record<Doc["status"], [Tone, string]> = { submitted: ["warning", "Waiting for a check"], approved: ["success", "Approved"], rejected: ["muted", "Sent back"] };
export function DocRow({ d, children }: { d: Doc; children?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <a href={`/staff/document/${d.id}`} className="flex min-w-0 items-center gap-2 hover:text-accent-hi"><Download aria-hidden className="h-4 w-4 shrink-0 text-accent-hi" /><span className="truncate">{d.title}</span></a>
      <span className="text-xs text-muted">{fileSize(d.size)} · {date(d.created_at)}</span>
      {d.kind === "signed" ? <StatusBadge tone={DOC[d.status][0]}>{DOC[d.status][1]}</StatusBadge> : <StatusBadge tone="neutral">To sign</StatusBadge>}
      {children && <span className="ml-auto flex flex-wrap gap-2">{children}</span>}
    </li>
  );
}
