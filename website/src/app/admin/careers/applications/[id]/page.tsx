import { notFound } from "next/navigation";
import { ActionForm, Field } from "@/components/ActionForm";
import { StatusBadge } from "@/components/ui";
import { assignAction, messageAction, noteAction, statusAction } from "@/app/actions/admin";
import { reviewDetail, reviewerOptions } from "@/lib/services/applications";
import { requireStaff } from "@/lib/session";
import { STATUSES, STATUS_LABEL } from "@/lib/labels";
import { date } from "@/lib/view";

export default async function Review({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff();
  const { id } = await params;
  const found = await reviewDetail(user.id, id);
  if (!found) notFound();
  const { app, notes, assigned, can, messages } = found;
  const options = await reviewerOptions(user.id, id);
  const links = [app.github_url, ...app.portfolio_links].filter(Boolean) as string[];
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <div className="min-w-0 space-y-8">
        <div>
          <h1 className="!text-2xl">{app.name}</h1>
          <p className="mt-1 text-sm text-muted">{app.listing_title} · {app.email}{app.optional_discord_username && ` · Discord: ${app.optional_discord_username}`} · {date(app.submitted_at)}</p>
          <div className="mt-2"><StatusBadge>{STATUS_LABEL[app.status]}</StatusBadge></div>
        </div>
        <dl className="space-y-4">
          {app.responses.map((r) => <div key={r.question}><dt className="text-sm text-muted">{r.question}</dt><dd className="whitespace-pre-line">{r.answer}</dd></div>)}
          {links.map((l) => <div key={l}><dt className="text-sm text-muted">Link</dt><dd className="break-all"><a className="link" href={l} rel="noopener noreferrer nofollow" target="_blank">{l}</a></dd></div>)}
        </dl>
        <section className="space-y-3">
          <h2>Messages with the applicant</h2>
          {messages.map((m) => <div key={m.id} className="card text-sm"><p className="text-xs text-muted">{m.from_applicant ? "Applicant" : "Recruitment team"} · {date(m.created_at)}</p><p className="whitespace-pre-line">{m.body}</p></div>)}
          {can.message ? <ActionForm action={messageAction.bind(null, app.id)} submit="Send to applicant" resetOnOk><Field label="Message (visible to the applicant)" name="body" textarea required /></ActionForm>
            : <p className="text-sm text-muted">You cannot send messages for this department.</p>}
        </section>
      </div>
      <aside className="space-y-6" aria-label="Review tools">
        {can.decide && app.status !== "withdrawn" && (
          <ActionForm action={statusAction.bind(null, app.id)} submit="Update status" className="card space-y-3">
            <label className="block"><span className="label">Status</span>
              <select key={app.status} className="input" name="status" defaultValue={app.status}>{STATUSES.filter((s) => s !== "withdrawn").map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></label>
          </ActionForm>
        )}
        <section className="card space-y-3">
          <h2 className="!text-base">Reviewers</h2>
          {!assigned.length && <p className="text-sm text-muted">No one assigned.</p>}
          {assigned.map((a) => can.decide ? (
            <ActionForm key={a.reviewer_id} action={assignAction.bind(null, app.id)} submit="Remove" buttonClass="btn btn-sm" className="flex items-center justify-between gap-2 text-sm">
              <span>{a.name}</span><input type="hidden" name="reviewer" value={a.reviewer_id} /><input type="hidden" name="remove" value="1" />
            </ActionForm>
          ) : <p key={a.reviewer_id} className="text-sm">{a.name}</p>)}
          {can.decide && options.length > 0 && (
            <ActionForm action={assignAction.bind(null, app.id)} submit="Assign" buttonClass="btn btn-sm">
              <label className="block"><span className="label">Add reviewer</span><select className="input" name="reviewer">{options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
            </ActionForm>
          )}
        </section>
        <section className="card space-y-3">
          <h2 className="!text-base">Private notes</h2>
          <p className="text-xs text-muted">Never shown to the applicant.</p>
          {notes.map((n) => <div key={n.id} className="border-b border-line pb-2 text-sm"><p className="text-xs text-muted">{n.reviewer ?? "Former reviewer"} · {date(n.created_at)}</p><p className="whitespace-pre-line">{n.private_notes}</p></div>)}
          <ActionForm action={noteAction.bind(null, app.id)} submit="Add note" buttonClass="btn btn-sm" resetOnOk><Field label="New note" name="note" textarea rows={3} required /></ActionForm>
        </section>
      </aside>
    </div>
  );
}
