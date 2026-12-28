import { notFound } from "next/navigation";
import { DepartmentForm } from "@/components/AdminForms";
import { asUser } from "@/lib/db";
import type { Department } from "@/lib/queries";
import { requireStaff } from "@/lib/session";

export default async function EditDepartment({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff("org.manage");
  const id = Number((await params).id);
  const all = await asUser(user.id, (tx) => tx.query<Department>("select * from departments"));
  const d = all.find((x) => x.id === id);
  if (!d) notFound();
  return <div className="max-w-3xl space-y-6"><h1 className="!text-2xl">{d.name}</h1><DepartmentForm d={d} /></div>;
}
