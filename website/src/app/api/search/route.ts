import { getFaqs, getListings, getOrg } from "@/lib/queries";
import { pathways } from "@/lib/pathways";
import { currentUser, isTeam, needsDiscord } from "@/lib/session";
import type { SearchItem } from "@/lib/search";

export const dynamic = "force-dynamic";

/** Visitors find positions and questions. Roles, departments and pathways are only sent to staff. */
export async function GET() {
  const [{ departments, roles }, listings, faqs] = await Promise.all([getOrg(), getListings(), getFaqs()]);
  const user = await currentUser();
  const structure: SearchItem[] = !isTeam(user) || needsDiscord(user!) ? [] : [
    ...roles.filter((r) => r.kind === "role").map((r) => ({ type: "Role" as const, title: r.title, text: `${r.description} ${departments.find((d) => d.id === r.department_id)?.name ?? ""}`, href: `/staff/organization/roles/${r.slug}` })),
    ...departments.map((d) => ({ type: "Department" as const, title: d.name, text: `${d.summary} ${d.description}`, href: `/staff/organization/departments/${d.slug}` })),
    ...pathways.map((p) => ({ type: "Career pathway" as const, title: `${p.title} pathway`, text: p.stages.flat().join(" ").replace(/-/g, " "), href: `/staff/organization/progression#${p.id}` })),
  ];
  const items: SearchItem[] = [
    ...structure,
    ...listings.map((l) => ({ type: "Job listing" as const, title: `${l.title}${l.accepting ? "" : " (closed)"}`, text: l.summary, href: `/recruitment/${l.slug}` })),
    ...faqs.map((f) => ({ type: "FAQ" as const, title: f.question, text: f.answer, href: `/faq#faq-${f.id}` })),
  ];
  return Response.json(items, { headers: { "Cache-Control": "private, no-store" } });
}
