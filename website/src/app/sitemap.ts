import type { MetadataRoute } from "next";
import { getListings, getOrg, getPeople } from "@/lib/queries";
import { siteUrl } from "@/lib/env";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ departments, roles }, listings, people] = await Promise.all([getOrg(), getListings(), getPeople()]);
  const paths = [
    "", "/support", "/organization", "/departments", "/roles", "/careers", "/careers/progression", "/recruitment", "/community-contributions", "/faq", "/contact",
    "/privacy", "/terms", "/applicant-privacy", "/accessibility", ...(people.length ? ["/team"] : []),
    ...departments.map((d) => `/departments/${d.slug}`),
    ...roles.filter((r) => r.kind === "role").map((r) => `/roles/${r.slug}`),
    ...listings.filter((l) => l.accepting).map((l) => `/careers/${l.slug}`),
  ];
  return paths.map((p) => ({ url: siteUrl() + p }));
}
