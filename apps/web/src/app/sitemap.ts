import type { MetadataRoute } from "next";

import {
  getCatalogCategories,
  getSitemapCatalogProducts,
} from "../lib/catalog";
import { getCanonicalSiteUrl } from "../lib/env";
import { isStorefrontMaintenance } from "../lib/maintenance";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (isStorefrontMaintenance()) {
    return [];
  }

  const siteUrl = getCanonicalSiteUrl();
  const [categories, products] = await Promise.all([
    getCatalogCategories(),
    getSitemapCatalogProducts(),
  ]);

  return [
    {
      changeFrequency: "daily",
      priority: 1,
      url: siteUrl,
    },
    {
      changeFrequency: "daily",
      priority: 0.9,
      url: `${siteUrl}/catalog`,
    },
    {
      changeFrequency: "monthly",
      priority: 0.5,
      url: `${siteUrl}/delivery`,
    },
    ...["recipes", "wholesale", "gift-box"].map((path) => ({
      changeFrequency: "monthly" as const,
      priority: 0.6,
      url: `${siteUrl}/${path}`,
    })),
    ...categories.map((category) => ({
      changeFrequency: "weekly" as const,
      priority: 0.8,
      url: `${siteUrl}/catalog/${category.slug}`,
    })),
    ...products.map((product) => ({
      changeFrequency: "weekly" as const,
      priority: 0.7,
      url: `${siteUrl}/product/${product.slug}`,
    })),
  ];
}
