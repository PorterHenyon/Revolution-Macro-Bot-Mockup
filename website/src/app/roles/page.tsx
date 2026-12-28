import type { Metadata } from "next";
import { RoleDirectory } from "@/components/Explorers";
import { PageHeader } from "@/components/ui";
import { getListings, getOrg } from "@/lib/queries";
import { deptName, roleStatus } from "@/lib/view";

export const metadata: Metadata = { title: "Roles", description: "Every Revolution Macro role, searchable by department and type." };

export default async function Roles() {
  const [{ departments, roles }, listings] = await Promise.all([getOrg(), getListings()]);
  const items = roles.filter((role) => role.kind === "role").map((role) => {
    const status = roleStatus(role, listings);
    const tags = [
      role.is_leadership && "Leadership", role.is_technical && "Technical", role.is_community_facing && "Community-facing",
      role.is_entry_level && "Entry-level or training", role.paid_status === "paid" && "Paid", role.status === "planned" && "Planned", status.open.length && "Currently open",
    ].filter(Boolean) as string[];
    return { role: { ...role, legal_approval_reference: null }, dept: deptName(departments, role.department_id), status: { label: status.label, tone: status.tone }, tags };
  });
  return (
    <>
      <PageHeader eyebrow="Role directory" title="Roles">What each position does and where it sits. A listed role is not necessarily open.</PageHeader>
      <div className="wrap py-8"><RoleDirectory items={items} /></div>
    </>
  );
}
