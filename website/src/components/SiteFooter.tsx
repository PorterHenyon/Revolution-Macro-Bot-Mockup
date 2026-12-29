import Link from "next/link";

const cols: [string, [string, string][]][] = [
  ["Organization", [["/organization", "Structure"], ["/departments", "Departments"], ["/roles", "Roles"]]],
  ["Careers", [["/careers", "Openings"], ["/careers/progression", "Progression"], ["/recruitment", "Recruitment process"], ["/community-contributions", "Community contributions"]]],
  ["Help", [["/support", "Get support"], ["/faq", "FAQ"], ["/contact", "Contact"], ["/accessibility", "Accessibility"]]],
  ["Legal", [["/privacy", "Privacy Policy"], ["/terms", "Terms of Use"], ["/applicant-privacy", "Applicant Privacy Notice"]]],
];

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line bg-bg2">
      <div className="wrap grid gap-8 py-10 sm:grid-cols-4">
        {cols.map(([title, links]) => (
          <div key={title}>
            <p className="eyebrow mb-3">{title}</p>
            <ul className="space-y-2 text-sm">
              {links.map(([href, label]) => <li key={href}><Link href={href} className="text-muted hover:text-fg">{label}</Link></li>)}
            </ul>
          </div>
        ))}
      </div>
      <p className="wrap border-t border-line py-4 text-xs text-muted">
        Revolution Macro is a community software project. It is not affiliated with or endorsed by the developer of Bee Swarm Simulator or by Roblox.
      </p>
    </footer>
  );
}
