import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm, Field } from "@/components/ActionForm";
import { FilePicker } from "@/components/FilePicker";
import { Thread } from "@/components/Thread";
import { AutoRefresh, CopyButton, RememberTicket } from "@/components/TicketBits";
import { StatusBadge } from "@/components/ui";
import { visitorReplyAction, visitorSolvedAction } from "@/app/actions/support";
import { ticketForVisitor } from "@/lib/services/support";

export const metadata: Metadata = { title: "Your Ticket", robots: { index: false, follow: false } };

const STATUS = {
  open: ["neutral", "Waiting for support"], waiting: ["warning", "Support replied"], developer: ["accent", "With the developer"], solved: ["success", "Solved"],
} as const;

export default async function VisitorTicket({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ new?: string }> }) {
  const [{ token }, { new: isNew }] = await Promise.all([params, searchParams]);
  const t = await ticketForVisitor(token);
  if (!t) notFound();
  const [tone, label] = STATUS[t.status];
  return (
    <div className="wrap max-w-3xl space-y-6 py-8">
      <AutoRefresh />
      <RememberTicket number={t.number} subject={t.subject} token={token} />
      <header>
        <div className="flex flex-wrap items-center gap-3"><p className="text-muted">Ticket #{t.number}</p><StatusBadge tone={tone}>{label}</StatusBadge></div>
        <h1 className="mt-1 !text-2xl">{t.subject}</h1>
      </header>
      <div role={isNew ? "status" : undefined} className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${isNew ? "border-ok/60" : "border-line"}`}>
        <p>{isNew ? "Got it. Keep this page's link: it's how you get back here. " : "This page is your ticket. "}<span className="text-muted">Anyone with the link can read it.</span></p>
        <CopyButton />
      </div>
      <Thread messages={t.messages} me="user" visitor={t.name} fileBase={`/support/t/${token}/file`} />
      <div className="rounded-xl border border-line bg-surface p-4 sm:p-5">
        {t.logs_requested && <p className="mb-4 rounded-lg border border-warn/60 px-3 py-2 text-sm"><strong>Support needs your log.</strong> Attach the log file below.</p>}
        <ActionForm action={visitorReplyAction.bind(null, token)} submit="Send" resetOnOk>
          <Field label={t.status === "solved" ? "Still happening? Reply to reopen it" : "Reply"} name="body" textarea rows={3} />
          <FilePicker highlight={t.logs_requested} label={t.logs_requested ? "Attach your log" : undefined} />
        </ActionForm>
      </div>
      {t.status !== "solved" && <ActionForm action={visitorSolvedAction.bind(null, token)} submit="It's fixed, close my ticket" buttonClass="btn" />}
    </div>
  );
}
