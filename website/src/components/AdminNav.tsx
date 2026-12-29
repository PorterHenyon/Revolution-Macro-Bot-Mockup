"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Briefcase, Bug, ExternalLink, FileText, History, Inbox, KeyRound, LayoutDashboard, LifeBuoy, Lock, Network, Users } from "lucide-react";

const ICONS = { overview: LayoutDashboard, applications: Users, listings: Briefcase, organization: Network, content: FileText, messages: Inbox, users: KeyRound, audit: History, tickets: LifeBuoy, bugs: Bug, team: Users, security: Lock, support: ExternalLink };
export type AdminLink = { key: keyof typeof ICONS; label: string; href?: string; count?: number };

export function AdminNav({ links, base = "/admin/careers", label: navLabel = "Administration" }: { links: AdminLink[]; base?: string; label?: string }) {
  const path = usePathname();
  return (
    <nav aria-label={navLabel} className="flex gap-1 overflow-x-auto lg:sticky lg:top-20 lg:flex-col">
      {links.map(({ key, label, count, href: external }) => {
        const href = external ?? `${base}${key === "overview" ? "" : `/${key}`}`;
        const active = key === "overview" ? path === href : path.startsWith(href);
        const Icon = ICONS[key];
        return (
          <Link key={key} href={href} aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center gap-2.5 rounded-lg border-l-2 px-3 py-2 text-sm ${active ? "border-accent bg-surface text-fg" : "border-transparent text-muted hover:bg-surface hover:text-fg"}`}>
            <Icon aria-hidden className="h-4 w-4" />{label}{!!count && <span className="ml-auto rounded-full bg-accent px-1.5 text-xs text-white">{count}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
