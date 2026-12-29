import type { Metadata } from "next";
import { OrganizationalTree, type OrgNode } from "@/components/OrganizationalTree";
import { PageHeader, StatusBadge } from "@/components/ui";
import { getListings, getOrg, getPeople } from "@/lib/queries";
import { classificationLabel, deptName, discordLabel, isCurrent, roleStatus } from "@/lib/view";

export const metadata: Metadata = { title: "Organization", description: "The Revolution Macro organization chart: roles, departments and reporting lines." };

export default async function Organization() {
  const [{ departments, roles, settings }, listings, people] = await Promise.all([getOrg(), getListings(), getPeople()]);
  // Only public fields are sent to the browser.
  const nodes: OrgNode[] = roles.filter((r) => r.status !== "inactive" || r.kind === "role").map((r) => {
    const status = roleStatus(r, listings);
    const dept = departments.find((d) => d.id === r.department_id);
    const manager = roles.find((m) => m.id === r.reports_to_role_id);
    return {
      id: r.id, slug: r.slug, title: r.title, parentId: r.reports_to_role_id, dept: deptName(departments, r.department_id), deptSlug: dept?.slug ?? null,
      // Label the two top-level branches.
      branch: manager && manager.department_id === null ? dept?.name ?? null : null,
      isArea: r.kind === "area", status: isCurrent(r) ? r.status : "inactive", tone: status.tone, statusLabel: status.label,
      overview: r.description, responsibilities: r.responsibilities, authority: r.authority, skills: r.required_skills, progression: r.growth,
      classification: classificationLabel(r), discord: discordLabel(r), openingSlug: status.open[0]?.slug ?? null,
      people: people.filter((p) => p.public_role_id === r.id).map((p) => p.display_name),
    };
  });
  const proposed = settings.structure_status !== "approved";

  return (
    <>
      <PageHeader wide title="How the team is organized">
        Liam is the owner and lead developer. Yukon runs operations and Quassit runs the staff team. Select any role for details.
      </PageHeader>
      <div className="wrap max-w-[100rem] space-y-4 py-8">
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <StatusBadge tone={proposed ? "warning" : "success"}>{proposed ? "Proposed structure" : "Approved structure"}</StatusBadge>
          Dashed outlines are planned or inactive positions. A role in this chart is not a job opening.
        </p>
        <OrganizationalTree nodes={nodes} />
      </div>
    </>
  );
}
