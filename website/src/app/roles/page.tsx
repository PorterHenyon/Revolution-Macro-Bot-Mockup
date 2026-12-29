import type { Metadata } from "next";
import Link from "next/link";
import { DeptIcon } from "@/components/dept";
import { PageHeader } from "@/components/ui";
import { getListings, getOrg, getPeople } from "@/lib/queries";
import { deptName, roleStatus, TIERS, tierOf } from "@/lib/view";

export const metadata: Metadata = { title: "Roles", description: "Every Revolution Macro role, from the owner down to starting positions." };

export default async function Roles() {
  const [{ departments, roles }, listings, people] = await Promise.all([getOrg(), getListings(), getPeople()]);
  const all = roles.filter((r) => r.kind === "role");
  return (
    <>
      <PageHeader title="Roles">Ordered by responsibility, top to bottom. Pick one to see what it does. Dashed roles are planned.</PageHeader>
      <div className="wrap py-10">
        <ol className="overflow-hidden rounded-xl border border-line">
          {TIERS.map(([name, color], tier) => {
            const inTier = all.filter((r) => tierOf(r) === tier);
            return inTier.length > 0 && (
              <li key={name} className="flex border-b border-line last:border-0 max-sm:flex-col">
                <h2 className="flex shrink-0 items-center justify-center p-3 text-center !text-base !font-semibold text-black sm:w-32" style={{ background: color }}>{name}</h2>
                <ul className="flex flex-1 flex-wrap gap-2 bg-surface p-2.5">
                  {inTier.map((r) => {
                    const holders = people.filter((p) => p.public_role_id === r.id).map((p) => p.display_name).join(", ");
                    const open = roleStatus(r, listings).open.length > 0;
                    return (
                      <li key={r.id} className="max-sm:w-full">
                        <Link href={`/roles/${r.slug}`} className={`flex h-full items-center gap-2.5 rounded-lg border bg-bg2 py-2 pl-2 pr-3.5 transition-colors hover:border-accent-hi ${r.status === "planned" ? "border-dashed border-line2 text-muted" : "border-line2"}`}>
                          <DeptIcon slug={departments.find((d) => d.id === r.department_id)?.slug ?? null} size="h-9 w-9" />
                          <span>
                            <span className="block text-sm font-medium leading-tight">{r.title}{r.status === "planned" && <span className="sr-only"> (planned)</span>}</span>
                            <span className="text-xs text-muted">{holders || deptName(departments, r.department_id)}{open && <span className="text-ok"> · Open</span>}</span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}
