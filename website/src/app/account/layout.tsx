import type { Metadata } from "next";
import Link from "next/link";
import { signOutAction } from "@/app/actions/auth";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="wrap max-w-4xl py-8">
      <nav aria-label="Account" className="mb-8 flex flex-wrap items-center gap-2 border-b border-line pb-3">
        <Link className="btn btn-sm" href="/account/applications">My applications</Link>
        <Link className="btn btn-sm" href="/account/security">Security</Link>
        <form action={signOutAction} className="ml-auto"><button className="btn btn-sm">Sign out</button></form>
      </nav>
      {children}
    </div>
  );
}
