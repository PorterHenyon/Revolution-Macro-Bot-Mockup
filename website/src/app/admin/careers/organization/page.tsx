import Link from "next/link";
import { AdminDataTable } from "@/components/AdminDataTable";
import { DepartmentForm, RoleForm } from "@/components/AdminForms";
import { asUser } from "@/lib/db";
import type { Department, Role } from "@/lib/queries";
import { requireStaff } from "@/lib/session";

export default async function Organization() {
  const user = await requireStaff("org.manage");
  const { departments, roles } = await asUser(user.id, async (tx) => ({
    departments: await tx.query<Department>("select * from departments order by display_order, id"),
    roles: await tx.query<Role>("select * from roles order by display_order, id"),
  }));
  const vis = (v: boolean) => (v ? "Public" : "Hidden");
  return (
    <div className="space-y-8">
      <div><h1 className="!text-2xl">Organization</h1><p className="text-sm text-muted">The chart is built from each role’s “Reports to” field. Changes are kept as reporting history.</p></div>
      <section className="space-y-3">
        <h2>Departments</h2>
        <AdminDataTable caption="Departments" empty="No departments." head={["Name", "Status", "Visibility"]}
          rows={departments.map((d) => ({ key: d.id, cells: [<Link key="n" className="link" href={`/admin/careers/organization/departments/${d.id}`}>{d.name}</Link>, d.status, vis(d.public_visibility)] }))} />
        <details className="card"><summary className="cursor-pointer font-medium">New department</summary><div className="mt-4 max-w-3xl"><DepartmentForm /></div></details>
      </section>
      <section className="space-y-3">
        <h2>Roles and reporting lines</h2>
        <AdminDataTable caption="Roles" empty="No roles." head={["Role", "Reports to", "Status", "Visibility"]}
          rows={roles.map((r) => ({ key: r.id, cells: [<Link key="n" className="link" href={`/admin/careers/organization/roles/${r.id}`}>{r.title}</Link>, roles.find((m) => m.id === r.reports_to_role_id)?.title ?? "—", r.status, vis(r.public_visibility)] }))} />
        <details className="card"><summary className="cursor-pointer font-medium">New role</summary><div className="mt-4 max-w-3xl"><RoleForm roles={roles} departments={departments} /></div></details>
      </section>
    </div>
  );
}
