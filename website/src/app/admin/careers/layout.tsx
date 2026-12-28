import type { Metadata } from "next";
import { AdminNav, type AdminLink } from "@/components/AdminNav";
import { hasPermission, requireStaff } from "@/lib/session";

export const metadata: Metadata = { title: "Recruitment Administration", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  const links: (AdminLink & { permission?: string })[] = [
    { key: "overview", label: "Dashboard" }, { key: "applications", label: "Applications" }, { key: "listings", label: "Listings", permission: "listings.manage" },
    { key: "organization", label: "Organization", permission: "org.manage" }, { key: "content", label: "Content", permission: "org.manage" },
    { key: "messages", label: "Messages", permission: "messages.view" }, { key: "users", label: "Permissions", permission: "users.manage" }, { key: "audit", label: "Audit history", permission: "audit.view" },
  ];
  return (
    <div className="wrap grid max-w-[90rem] items-start gap-6 py-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <AdminNav links={links.filter((l) => !l.permission || hasPermission(user, l.permission)).map(({ key, label }) => ({ key, label }))} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
