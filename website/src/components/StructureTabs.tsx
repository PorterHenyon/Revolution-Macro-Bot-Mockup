"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const BASE = "/staff/organization";
const TABS = [["", "Chart"], ["/roles", "Roles"], ["/departments", "Departments"], ["/progression", "Progression"]];

export function StructureTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Structure" className="flex flex-wrap gap-2">
      {TABS.map(([p, label]) => {
        const active = p ? path.startsWith(BASE + p) : path === BASE;
        return <Link key={label} href={BASE + p} aria-current={active ? "page" : undefined}
          className={`rounded-full border px-3.5 py-1.5 text-sm ${active ? "border-accent bg-accent text-white" : "border-line2 text-muted hover:text-fg"}`}>{label}</Link>;
      })}
    </nav>
  );
}
