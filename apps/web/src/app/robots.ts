import type { MetadataRoute } from "next";

import { getCanonicalSiteUrl } from "../lib/env";
import { isStorefrontMaintenance } from "../lib/maintenance";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getCanonicalSiteUrl();

  if (isStorefrontMaintenance()) {
    return {
      host: siteUrl,
      rules: {
        disallow: "/",
        userAgent: "*",
      },
    };
  }

  return {
    host: siteUrl,
    rules: {
      allow: "/",
      disallow: [
        "/account",
        "/admin",
        "/auth",
        "/cart",
        "/checkout",
        "/wishlist",
      ],
      userAgent: "*",
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
