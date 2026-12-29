import type { Metadata } from "next";
import { AdminNav, type AdminLink } from "@/components/AdminNav";
import { signOutAction } from "@/app/actions/auth";
import { requireMfa } from "@/lib/env";
import { listTickets } from "@/lib/services/support";
import { hasPermission, requireTeam } from "@/lib/session";

export const metadata: Metadata = { title: "Staff", robots: { index: false, follow: false } };

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const user = await requireTeam();
  const can = (p: string) => hasPermission(user, p) && (user.mfa || !requireMfa());
  const waiting = can("support.tickets") ? (await listTickets(user.id, "open")).counts.open : 0;
  const links: AdminLink[] = [
    { key: "overview", label: "Home" },
    ...(can("support.tickets") ? [{ key: "tickets", label: "Tickets", count: waiting } as const] : []),
    ...(can("support.bugs") || can("support.tickets") ? [{ key: "bugs", label: "Bugs" } as const] : []),
    ...(can("staff.manage") || can("support.supervise") ? [{ key: "team", label: "Team" } as const] : []),
    { key: "organization", label: "Structure" },
    { key: "security", label: "Security", href: "/account/security" },
    { key: "support", label: "Public page", href: "/support" },
  ];
  return (
    <div className="wrap grid max-w-[90rem] items-start gap-6 py-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <div className="min-w-0 lg:sticky lg:top-20">
        <AdminNav links={links} base="/staff" label="Staff" />
        <form action={signOutAction} className="mt-3 hidden lg:block"><button className="btn btn-sm">Sign out</button></form>
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
