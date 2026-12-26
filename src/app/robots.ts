import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/summary", "/summary/", "/privacy", "/terms", "/contact"],
        disallow: ["/app/", "/admin/", "/api/", "/invite/", "/reset-password/", "/forgot-password", "/01/"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
