import { ActionForm } from "@/components/ActionForm";
import { EmptyState } from "@/components/ui";
import { handledAction } from "@/app/actions/admin";
import { listContactMessages } from "@/lib/services/admin";
import { requireStaff } from "@/lib/session";
import { date } from "@/lib/view";

export default async function Messages() {
  const user = await requireStaff("messages.view");
  const messages = await listContactMessages(user.id);
  return (
    <div className="max-w-3xl space-y-3">
      <h1 className="!text-2xl">Contact messages</h1>
      {!messages.length && <EmptyState title="No messages." />}
      {messages.map((m) => (
        <article key={m.id} className="card space-y-2 text-sm">
          <p className="text-muted">{m.department ?? "General"} · {m.name} · <a className="link" href={`mailto:${m.email}`}>{m.email}</a> · {date(m.created_at)}</p>
          <p className="whitespace-pre-line">{m.message}</p>
          {m.handled_at ? <span className="badge">Handled {date(m.handled_at)}</span> : <ActionForm action={handledAction.bind(null, m.id)} submit="Mark handled" buttonClass="btn btn-sm" />}
        </article>
      ))}
    </div>
  );
}
