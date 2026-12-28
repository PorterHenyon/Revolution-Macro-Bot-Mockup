import type { Metadata } from "next";
import { DepartmentCard, PageHeader } from "@/components/ui";
import { getOrg } from "@/lib/queries";

export const metadata: Metadata = { title: "Departments", description: "The departments of Revolution Macro and what each is responsible for." };

export default async function Departments() {
  const { departments } = await getOrg();
  return (
    <>
      <PageHeader eyebrow="Departments" title="Areas of responsibility">Each department has its own page covering its work, roles, reporting lines and progression.</PageHeader>
      <div className="wrap py-8"><div className="grid-cards">{departments.map((d) => <DepartmentCard key={d.id} d={d} />)}</div></div>
    </>
  );
}
