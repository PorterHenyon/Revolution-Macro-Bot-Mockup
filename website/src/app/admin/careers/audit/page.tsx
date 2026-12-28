import { AdminDataTable } from "@/components/AdminDataTable";
import { listAudit } from "@/lib/services/admin";
import { requireStaff } from "@/lib/session";

export default async function Audit() {
  const user = await requireStaff("audit.view");
  const rows = await listAudit(user.id);
  return (
    <div className="space-y-4">
      <h1 className="!text-2xl">Audit history</h1>
      <AdminDataTable caption="Latest 300 administrative actions" empty="No actions recorded." head={["When (UTC)", "Who", "Action", "Target", "Details"]}
        rows={rows.map((r) => ({ key: r.id, cells: [new Date(r.timestamp).toISOString().slice(0, 19).replace("T", " "), r.actor ?? "Deleted account", r.action, `${r.target_type} ${r.target_id ?? ""}`, <code key="m" className="break-all text-xs text-muted">{JSON.stringify(r.safe_metadata)}</code>] }))} />
    </div>
  );
}
