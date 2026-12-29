import Link from "next/link";
import { currentUser, isStaff, isTeam } from "@/lib/session";
import { NavLinks, MobileNav } from "./Nav";
import { SearchDialog } from "./SearchDialog";

export async function SiteHeader() {
  const user = await currentUser();
  const account = user
    ? [isTeam(user) ? { href: "/staff", label: "Staff" } : { href: "/account/applications", label: "My account" }, ...(isStaff(user) ? [{ href: "/admin/careers", label: "Admin" }] : [])]
    : [{ href: "/sign-in", label: "Sign In" }];
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/95 backdrop-blur">
      <div className="wrap flex h-14 max-w-7xl items-center gap-4">
        <Link href="/" className="flex shrink-0 items-center gap-2 text-sm font-semibold tracking-tight">
          {/* The wordmark is served by the main Revolution Macro site. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <span className="relative block h-10 w-40 overflow-hidden">
            <img src="https://revolutionmacro.com/images/brand/revo-wordmark.png" alt="Revolution Macro" width={160} height={160} className="absolute left-0 top-1/2 h-40 w-40 max-w-none -translate-y-1/2" />
          </span>
        </Link>
        <NavLinks />
        <div className="ml-auto flex items-center gap-2">
          <span className="max-sm:hidden"><SearchDialog /></span>
          <Link href="/support" className="btn btn-sm lg:hidden">BSS help</Link>
          {account.map((a) => <Link key={a.href} href={a.href} className="btn btn-sm hidden xl:inline-flex">{a.label}</Link>)}
          <MobileNav extra={account}><SearchDialog /></MobileNav>
        </div>
      </div>
    </header>
  );
}
