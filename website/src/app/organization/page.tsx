import type { Metadata } from "next";
import { OrganizationalTree, type OrgNode } from "@/components/OrganizationalTree";
import { PageHeader, StatusBadge } from "@/components/ui";
import { getListings, getOrg } from "@/lib/queries";
import { classificationLabel, deptName, discordLabel, isCurrent, roleStatus } from "@/lib/view";

export const metadata: Metadata = { title: "Organization", description: "The Revolution Macro organization chart: roles, departments and reporting lines." };

export default async function Organization() {
  const [{ departments, roles, settings }, listings] = await Promise.all([getOrg(), getListings()]);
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
    };
  });
  const proposed = settings.structure_status !== "approved";

  return (
    <>
      <PageHeader wide eyebrow="Organization" title="How the team is organized">
        Who leads each area, who reports to whom and what each role covers. Select any role for details.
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
