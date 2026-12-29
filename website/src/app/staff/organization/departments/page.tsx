import type { Metadata } from "next";
import Link from "next/link";
import { DeptIcon, deptColor } from "@/components/dept";
import { PageHeader, StatusBadge } from "@/components/ui";
import { getOrg, getPeople } from "@/lib/queries";
import { requireTeam } from "@/lib/session";

export const metadata: Metadata = { title: "Departments" };

export default async function Departments() {
  await requireTeam();
  const [{ departments, roles }, people] = await Promise.all([getOrg(), getPeople()]);
  return (
    <>
      <PageHeader title="Departments">Who does what, and who runs it.</PageHeader>
      <ul className="wrap grid gap-5 py-10 md:grid-cols-2">
        {departments.map((d) => {
          const color = deptColor(d.slug);
          const team = roles.filter((r) => r.department_id === d.id);
          const lead = team.find((r) => r.is_leadership);
          const names = people.filter((p) => p.public_role_id === lead?.id).map((p) => p.display_name).join(", ");
          return (
            <li key={d.id} className="relative flex flex-col overflow-hidden rounded-xl border border-line bg-surface">
              <div className="flex items-center gap-4 p-5" style={{ background: `linear-gradient(100deg, ${color}38, ${color}0a)` }}>
                <DeptIcon slug={d.slug} size="h-14 w-14" />
                <div className="min-w-0">
                  <h2 className="!text-xl"><Link href={`/staff/organization/departments/${d.slug}`} className="after:absolute after:inset-0">{d.name}</Link></h2>
                  {lead && <p className="text-sm text-muted">{names ? <>Run by <strong className="font-medium text-fg">{names}</strong></> : `Run by the ${lead.title}`}</p>}
                </div>
                {d.status === "planned" && <span className="ml-auto"><StatusBadge tone="warning">Planned</StatusBadge></span>}
              </div>
              <div className="flex flex-1 flex-col gap-4 p-5">
                <p>{d.summary}</p>
                <ul className="space-y-1.5 text-sm text-muted">
                  {d.responsibilities.slice(0, 3).map((r) => <li key={r} className="flex gap-2"><span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color }} />{r}</li>)}
                </ul>
                <ul aria-label="Roles" className="mt-auto flex flex-wrap gap-1.5 text-xs">
                  {team.map((r) => <li key={r.id} className={`rounded-full border px-2.5 py-1 ${r.status === "planned" ? "border-dashed border-line2 text-muted" : "border-line2"}`}>{r.title}</li>)}
                </ul>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
