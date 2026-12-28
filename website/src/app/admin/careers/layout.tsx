import type { Metadata } from "next";
import Link from "next/link";
import { hasPermission, requireStaff } from "@/lib/session";

export const metadata: Metadata = { title: "Recruitment Administration", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  const links: [string, string, string?][] = [
    ["", "Overview"], ["/applications", "Applications"], ["/listings", "Listings", "listings.manage"], ["/organization", "Organization", "org.manage"],
    ["/content", "Content", "org.manage"], ["/messages", "Messages", "messages.view"], ["/users", "Permissions", "users.manage"], ["/audit", "Audit history", "audit.view"],
  ];
  return (
    <div className="wrap py-8">
      <nav aria-label="Administration" className="mb-8 flex flex-wrap gap-2 border-b border-line pb-3">
        {links.filter(([, , p]) => !p || hasPermission(user, p)).map(([href, label]) => <Link key={label} className="btn btn-sm" href={`/admin/careers${href}`}>{label}</Link>)}
      </nav>
      {children}
    </div>
  );
}
