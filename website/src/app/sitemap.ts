import type { MetadataRoute } from "next";
import { getListings } from "@/lib/queries";
import { siteUrl } from "@/lib/env";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const listings = await getListings();
  return [
    "", "/support", "/community-contributions", "/faq", "/contact", "/privacy", "/terms", "/applicant-privacy", "/accessibility",
    ...listings.filter((l) => l.accepting).map((l) => `/recruitment/${l.slug}`),
  ].map((p) => ({ url: siteUrl() + p }));
}
