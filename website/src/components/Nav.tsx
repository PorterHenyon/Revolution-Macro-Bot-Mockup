"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const LINKS = [
  { href: "/", label: "Overview" }, { href: "/organization", label: "Organization" }, { href: "/departments", label: "Departments" },
  { href: "/roles", label: "Roles" }, { href: "/careers", label: "Careers" }, { href: "/community-contributions", label: "Contribute" }, { href: "/faq", label: "FAQ" },
];

function useActive() {
  const path = usePathname();
  return (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
}

export function NavLinks() {
  const active = useActive();
  return (
    <nav aria-label="Main" className="mx-auto hidden items-center gap-0.5 lg:flex">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} aria-current={active(l.href) ? "page" : undefined}
          className={`rounded-full border px-2.5 py-1.5 text-[13px] whitespace-nowrap transition-colors ${active(l.href) ? "border-line bg-surface text-fg" : "border-transparent text-muted hover:text-fg"}`}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

export function MobileNav({ extra, children }: { extra: { href: string; label: string }[]; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const active = useActive();
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  return (
    <div className="xl:hidden" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button type="button" className="btn btn-sm" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(!open)}>
        {open ? "Close" : "Menu"}
      </button>
      {open && (
        <nav id="mobile-nav" aria-label="Menu" className="absolute inset-x-0 top-14 max-h-[calc(100vh-3.5rem)] overflow-y-auto border-b border-line bg-bg2 p-3">
          {[...LINKS, ...extra].map((l) => (
            <Link key={l.label} href={l.href} onClick={() => setOpen(false)} aria-current={active(l.href) ? "page" : undefined}
              className={`block border-l-2 px-3 py-2.5 text-sm ${active(l.href) ? "border-accent text-fg" : "border-transparent text-muted"}`}>
              {l.label}
            </Link>
          ))}
          <div className="px-3 pt-2 sm:hidden">{children}</div>
        </nav>
      )}
    </div>
  );
}
