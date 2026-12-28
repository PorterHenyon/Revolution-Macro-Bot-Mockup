import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";

export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/api", "/sign-in", "/sign-up", "/verify", "/forgot-password", "/reset-password", "/careers/*/apply"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
