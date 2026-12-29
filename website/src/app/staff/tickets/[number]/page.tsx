import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Field } from "@/components/ActionForm";
import { Select } from "@/components/AdminFields";
import { ConfirmationDialog } from "@/components/ConfirmationDialog";
import { TICKET_STATUS } from "@/components/StaffBits";
import { Thread } from "@/components/Thread";
import { AutoRefresh, When } from "@/components/TicketBits";
import { TicketReply } from "@/components/TicketReply";
import { StatusBadge } from "@/components/ui";
import { askLogsAction, assignAction, bugAction, sendBugAction, solveAction, takeAction } from "@/app/actions/support";
import { BUG_STATUS, CATEGORIES } from "@/lib/labels";
import { getTicket } from "@/lib/services/support";
import { supportTeam } from "@/lib/services/team";
import { hasPermission, requireTeam } from "@/lib/session";

export const metadata: Metadata = { title: "Ticket" };

export default async function StaffTicket({ params }: { params: Promise<{ number: string }> }) {
  const user = await requireTeam("support.tickets", "support.bugs");
  const n = Number((await params).number);
  const data = Number.isInteger(n) && n > 0 && n < 2 ** 31 ? await getTicket(user.id, n) : null;
  if (!data) notFound();
  const { ticket: t, bug, messages, earlier } = data;
  const support = hasPermission(user, "support.tickets"), dev = hasPermission(user, "support.bugs");
  const team = hasPermission(user, "support.supervise") && t.status !== "solved" ? await supportTeam(user.id) : null;
  const facts: [string, React.ReactNode][] = [
    ["From", t.name], ["About", CATEGORIES[t.category]], ["Macro version", t.version || "Not given"], ["Opened", <When key="w" at={t.created_at} />],
    ["Handled by", t.assignee ?? "Nobody yet"], ["Other tickets", support && earlier ? <Link key="l" className="link" href={`/staff/tickets?q=${encodeURIComponent(t.name)}`}>{earlier}</Link> : earlier || "None"],
  ];
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
      <AutoRefresh />
      <div className="space-y-5">
        <header>
          <Link href={support ? "/staff/tickets" : "/staff/bugs"} className="text-sm text-muted hover:text-fg">← {support ? "Tickets" : "Bugs"}</Link>
          <div className="mt-2 flex flex-wrap items-center gap-3"><h1 className="!text-2xl break-words">#{t.number} {t.subject}</h1><StatusBadge tone={TICKET_STATUS[t.status][0]}>{TICKET_STATUS[t.status][1]}</StatusBadge>{t.logs_requested && <StatusBadge tone="warning">Logs requested</StatusBadge>}</div>
        </header>
        {bug && (
          <section className="rounded-xl border border-warn/50 bg-surface p-4">
            <div className="flex flex-wrap items-center gap-2"><h2 className="!text-base">Bug: {bug.title}</h2><StatusBadge tone={bug.status === "fixed" ? "success" : "warning"}>{BUG_STATUS[bug.status]}</StatusBadge></div>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted">{bug.details}</p>
          </section>
        )}
        <Thread messages={messages} me="staff" visitor={t.name} fileBase="/staff/file" />
        <TicketReply number={t.number} canReply={support} />
      </div>

      <aside className="space-y-4 xl:sticky xl:top-20">
        {dev && bug && (
          <section className="card !border-warn/50">
            <h2 className="mb-3 !text-base">Developer</h2>
            <ActionForm key={bug.status} action={bugAction.bind(null, t.number)} submit="Update bug" className="space-y-3">
              <Select name="status" label="Status" value={bug.status} options={Object.entries(BUG_STATUS)} />
              <Field label="Message to support" name="note" textarea rows={3} hint="Private. Support passes it on." />
            </ActionForm>
          </section>
        )}
        {support && (
          <section className="card flex flex-col gap-2">
            <h2 className="mb-1 !text-base">Actions</h2>
            {t.status !== "solved" && <ActionForm action={solveAction.bind(null, t.number)} submit="Mark as solved" buttonClass="btn-primary w-full" className="space-y-2" />}
            <ConfirmationDialog trigger="Ask for logs" title="Ask for logs" description="They'll see this message and a box to attach the file. Usernames, tokens, emails and IP addresses are hidden automatically." confirm="Ask" action={askLogsAction.bind(null, t.number)}>
              <Field label="Message" name="body" textarea rows={4} required defaultValue="Could you attach your macro's log file? Use the box below this message. It helps us see what went wrong." />
            </ConfirmationDialog>
            <ConfirmationDialog trigger={bug ? "Send to developer again" : "Send to developer"} title="Send to developer" description="The whole ticket goes with it, including logs and pictures." confirm="Send" action={sendBugAction.bind(null, t.number)}>
              <Field label="Short title" name="title" required maxLength={140} defaultValue={bug?.title ?? t.subject} />
              <Field label="What happens, and how to make it happen" name="details" textarea rows={6} required defaultValue={bug?.details} />
            </ConfirmationDialog>
            <ActionForm action={takeAction.bind(null, t.number)} submit={t.assignee_id === user.id ? "Hand it back" : t.assignee_id ? "Take over" : "Take this ticket"} buttonClass="btn w-full" className="space-y-2" />
          </section>
        )}
        {team && (
          <section className="card">
            <h2 className="mb-3 !text-base">Supervisor</h2>
            <ActionForm key={t.assignee_id} action={assignAction.bind(null, t.number)} submit="Assign" buttonClass="btn" className="space-y-3">
              <Select name="userId" label="Give this ticket to" value={t.assignee_id} blank="Choose someone" options={team.map((p) => [p.user_id, `${p.name} (${p.stats.open} open)`])} />
            </ActionForm>
          </section>
        )}
        <dl className="card space-y-2.5 text-sm">{facts.map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl>
      </aside>
    </div>
  );
}
