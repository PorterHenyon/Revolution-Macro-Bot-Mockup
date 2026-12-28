import Link from "next/link";
import { currentUser, isStaff } from "@/lib/session";
import { NavLinks, MobileNav } from "./Nav";
import { SearchDialog } from "./SearchDialog";

export async function SiteHeader() {
  const user = await currentUser();
  const account = user
    ? [{ href: "/account/applications", label: "My account" }, ...(isStaff(user) ? [{ href: "/admin/careers", label: "Admin" }] : [])]
    : [{ href: "/sign-in", label: "Sign In" }];
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/95 backdrop-blur">
      <div className="wrap flex h-14 max-w-7xl items-center gap-4">
        <Link href="/" className="flex shrink-0 items-center gap-2 text-sm font-semibold tracking-tight">
          <span aria-hidden className="h-4 w-1 bg-accent" />
          Revolution Macro
        </Link>
        <NavLinks />
        <div className="ml-auto flex items-center gap-2">
          <SearchDialog />
          <Link href="/careers#openings" className="btn-primary btn-sm hidden sm:inline-flex">View Openings</Link>
          {account.map((a) => <Link key={a.href} href={a.href} className="btn btn-sm hidden xl:inline-flex">{a.label}</Link>)}
          <MobileNav extra={[{ href: "/careers#openings", label: "View Openings" }, ...account]} />
        </div>
      </div>
    </header>
  );
}
