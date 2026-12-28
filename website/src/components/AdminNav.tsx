"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Briefcase, FileText, History, Inbox, KeyRound, LayoutDashboard, Network, Users } from "lucide-react";

const ICONS = { overview: LayoutDashboard, applications: Users, listings: Briefcase, organization: Network, content: FileText, messages: Inbox, users: KeyRound, audit: History };
export type AdminLink = { key: keyof typeof ICONS; label: string };

export function AdminNav({ links }: { links: AdminLink[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Administration" className="flex gap-1 overflow-x-auto lg:sticky lg:top-20 lg:flex-col">
      {links.map(({ key, label }) => {
        const href = `/admin/careers${key === "overview" ? "" : `/${key}`}`;
        const active = key === "overview" ? path === href : path.startsWith(href);
        const Icon = ICONS[key];
        return (
          <Link key={key} href={href} aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center gap-2.5 rounded-lg border-l-2 px-3 py-2 text-sm ${active ? "border-accent bg-surface text-fg" : "border-transparent text-muted hover:bg-surface hover:text-fg"}`}>
            <Icon aria-hidden className="h-4 w-4" />{label}
          </Link>
        );
      })}
    </nav>
  );
}
