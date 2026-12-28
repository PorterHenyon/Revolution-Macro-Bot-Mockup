import Link from "next/link";
import { AdminDataTable } from "@/components/AdminDataTable";
import { StatusBadge } from "@/components/ui";
import { reviewQueue } from "@/lib/services/applications";
import { hasPermission, requireStaff } from "@/lib/session";
import { STATUSES, STATUS_LABEL } from "@/lib/labels";
import { date } from "@/lib/view";

export default async function Applications({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const user = await requireStaff();
  const filters = await searchParams;
  const rows = await reviewQueue(user.id, filters);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="!text-2xl">Applications</h1>
        {hasPermission(user, "applications.export") && <a className="btn btn-sm" href="/admin/careers/export">Export CSV</a>}
      </div>
      <form className="flex flex-wrap gap-2" role="search">
        <label><span className="sr-only">Search</span><input className="input" name="q" type="search" defaultValue={filters.q} placeholder="Applicant or position" /></label>
        <label><span className="sr-only">Status</span><select className="input" name="status" defaultValue={filters.status ?? ""}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></label>
        <button className="btn">Filter</button>
      </form>
      <AdminDataTable caption="Applications" empty="No applications to show." head={["Applicant", "Position", "Department", "Status", "Submitted"]}
        rows={rows.map((a) => ({ key: a.id, cells: [
          <Link key="n" className="link" href={`/admin/careers/applications/${a.id}`}>{a.name}</Link>, a.listing_title, a.department_name ?? "Executive",
          <StatusBadge key="s">{STATUS_LABEL[a.status]}</StatusBadge>, date(a.submitted_at)] }))} />
    </div>
  );
}
