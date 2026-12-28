import Link from "next/link";
import { reviewQueue } from "@/lib/services/applications";
import { requireStaff } from "@/lib/session";
import { PERMISSIONS } from "@/lib/labels";
import { emailConfigured } from "@/lib/email";
import { getOrg } from "@/lib/queries";

export default async function AdminHome() {
  const user = await requireStaff();
  const [queue, { departments, settings }] = await Promise.all([reviewQueue(user.id), getOrg()]);
  const waiting = queue.filter((a) => a.status === "submitted").length;
  const todo = [
    !emailConfigured() && "Email delivery is not configured: verification, reset and applicant messages are not sent.",
    !process.env.DATABASE_URL && "Using the local embedded database. Set DATABASE_URL before production.",
    settings.structure_status !== "approved" && "The organization structure is still labelled “Proposed”.",
  ].filter(Boolean) as string[];
  return (
    <div className="space-y-8">
      <h1 className="!text-2xl">Recruitment administration</h1>
      <div className="grid-cards">
        <Link href="/admin/careers/applications?status=submitted" className="card-link"><p className="text-3xl font-semibold">{waiting}</p><p className="text-sm text-muted">Applications awaiting review</p></Link>
        <Link href="/admin/careers/applications" className="card-link"><p className="text-3xl font-semibold">{queue.length}</p><p className="text-sm text-muted">Applications you can see</p></Link>
      </div>
      {todo.length > 0 && <section><h2>Needs attention</h2><ul className="prose-list mt-2 text-sm">{todo.map((t) => <li key={t}>{t}</li>)}</ul></section>}
      <section>
        <h2>Your permissions</h2>
        <ul className="prose-list mt-2 text-sm">
          {user.permissions.map((p, i) => <li key={i}>{PERMISSIONS[p.permission]} ({p.department_id ? departments.find((d) => d.id === p.department_id)?.name ?? "one department" : "all departments"})</li>)}
        </ul>
      </section>
    </div>
  );
}
