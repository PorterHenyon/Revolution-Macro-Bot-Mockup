import { notFound } from "next/navigation";
import { RoleForm } from "@/components/AdminForms";
import { asUser } from "@/lib/db";
import type { Department, Role } from "@/lib/queries";
import { requireStaff } from "@/lib/session";

export default async function EditRole({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff("org.manage");
  const id = Number((await params).id);
  const { departments, roles } = await asUser(user.id, async (tx) => ({
    departments: await tx.query<Department>("select * from departments order by display_order, id"),
    roles: await tx.query<Role>("select * from roles order by display_order, id"),
  }));
  const role = roles.find((r) => r.id === id);
  if (!role) notFound();
  return <div className="max-w-3xl space-y-6"><h1 className="!text-2xl">{role.title}</h1><RoleForm role={role} roles={roles} departments={departments} /></div>;
}
