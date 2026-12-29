import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Field } from "@/components/ActionForm";
import { ConfirmationDialog } from "@/components/ConfirmationDialog";
import { StatusBadge } from "@/components/ui";
import { replyAction, withdrawAction } from "@/app/actions/applicant";
import { myApplication } from "@/lib/services/applications";
import { requireUser } from "@/lib/session";
import { STATUS_LABEL } from "@/lib/labels";
import { date } from "@/lib/view";

export const metadata: Metadata = { title: "Application" };

export default async function ApplicationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ submitted?: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const found = await myApplication(user.id, id);
  if (!found) notFound();
  const { app, messages } = found;
  const live = !["withdrawn", "accepted", "not_selected"].includes(app.status);
  return (
    <div className="space-y-8">
      {(await searchParams).submitted && <p role="status" className="rounded-md border border-ok/60 px-3 py-2 text-sm">Your application was submitted.</p>}
      <div>
        <h1 className="!text-2xl">{app.listing_title}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted">
          <StatusBadge>{STATUS_LABEL[app.status]}</StatusBadge> Submitted {date(app.submitted_at)}
          <Link className="link" href={`/recruitment/${app.listing_slug}`}>View position</Link>
        </p>
        {app.status === "accepted" && <p className="mt-3 text-sm">Next: see <Link className="link" href="/#process">onboarding</Link>. Your contact will arrange the rest.</p>}
      </div>
      <section className="space-y-3">
        <h2>Messages</h2>
        {!messages.length && <p className="text-sm text-muted">No messages.</p>}
        <ul className="space-y-2">{messages.map((m) => <li key={m.id} className="card text-sm"><p className="text-xs text-muted">{m.from_applicant ? "You" : "Recruitment team"} · {date(m.created_at)}</p><p className="whitespace-pre-line">{m.body}</p></li>)}</ul>
        {live && <ActionForm action={replyAction.bind(null, app.id)} submit="Send" resetOnOk><Field label="Reply" name="body" textarea rows={3} required /></ActionForm>}
      </section>
      <section className="space-y-3">
        <h2>What you sent</h2>
        <dl className="space-y-3 text-sm">
          {app.responses.map((r) => <div key={r.question}><dt className="text-muted">{r.question}</dt><dd className="whitespace-pre-line">{r.answer}</dd></div>)}
          {app.optional_discord_username && <div><dt className="text-muted">Discord</dt><dd>{app.optional_discord_username}</dd></div>}
          {[app.github_url, ...app.portfolio_links].filter(Boolean).map((l) => <div key={l}><dt className="text-muted">Link</dt><dd className="break-all">{l}</dd></div>)}
        </dl>
      </section>
      {live && <ConfirmationDialog trigger="Withdraw application" title="Withdraw this application?" description="Reviewers will no longer consider it. You can apply again while the position is open." confirm="Withdraw" action={withdrawAction.bind(null, app.id)} />}
    </div>
  );
}
