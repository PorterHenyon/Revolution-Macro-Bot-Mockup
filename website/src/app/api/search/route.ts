import { getFaqs, getListings, getOrg } from "@/lib/queries";
import { pathways } from "@/lib/pathways";
import type { SearchItem } from "@/lib/search";

export const dynamic = "force-dynamic";

/** Public content only: these queries run as an anonymous visitor. */
export async function GET() {
  const [{ departments, roles }, listings, faqs] = await Promise.all([getOrg(), getListings(), getFaqs()]);
  const items: SearchItem[] = [
    ...roles.filter((r) => r.kind === "role").map((r) => ({ type: "Role" as const, title: r.title, text: `${r.description} ${departments.find((d) => d.id === r.department_id)?.name ?? ""}`, href: `/roles/${r.slug}` })),
    ...departments.map((d) => ({ type: "Department" as const, title: d.name, text: `${d.summary} ${d.description}`, href: `/departments/${d.slug}` })),
    ...pathways.map((p) => ({ type: "Career pathway" as const, title: `${p.title} pathway`, text: p.stages.flat().join(" ").replace(/-/g, " "), href: `/careers/progression#${p.id}` })),
    ...listings.map((l) => ({ type: "Job listing" as const, title: `${l.title}${l.accepting ? "" : " (closed)"}`, text: `${l.summary} ${l.role_title}`, href: `/careers/${l.slug}` })),
    ...faqs.map((f) => ({ type: "FAQ" as const, title: f.question, text: f.answer, href: `/faq#faq-${f.id}` })),
  ];
  return Response.json(items);
}
