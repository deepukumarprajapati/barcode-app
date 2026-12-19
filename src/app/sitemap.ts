import type { MetadataRoute } from "next";
import { toGtin14 } from "@/lib/barcode/gtin";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const staticPages: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: new Date(), changeFrequency: "weekly", priority: 1 },
    { url: `${base}/summary`, lastModified: new Date(), changeFrequency: "daily", priority: 0.9 },
  ];

  try {
    const products = await db.product.findMany({
      where: { status: "ACTIVE" },
      select: { gtin: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 50000,
    });
    const productPages: MetadataRoute.Sitemap = products.map((p) => ({
      url: `${base}/summary/${toGtin14(p.gtin)}`,
      lastModified: p.updatedAt,
      changeFrequency: "weekly",
      priority: 0.8,
    }));
    return [...staticPages, ...productPages];
  } catch {
    return staticPages;
  }
}
