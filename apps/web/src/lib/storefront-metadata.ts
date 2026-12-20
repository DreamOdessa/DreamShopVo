import type { Metadata } from "next";

import { getSiteUrl } from "./env";

const brand = "DreamShop";

export function storefrontMetadata({
  path,
  title,
  description,
  image,
  noindex = false,
}: {
  path: string;
  title: string;
  description: string;
  image?: { alt: string; url: string };
  noindex?: boolean;
}): Metadata {
  const url = new URL(path, getSiteUrl()).href;
  const shareImage = image ?? {
    alt: "DreamShop — натуральні фруктові чипси та смаколики",
    url: new URL("/opengraph-image", getSiteUrl()).href,
  };
  const fullTitle = `${title} - ${brand}`;

  return {
    alternates: { canonical: url },
    description,
    openGraph: {
      description,
      images: [shareImage],
      locale: "uk_UA",
      siteName: brand,
      title: fullTitle,
      type: "website",
      url,
    },
    robots: { follow: true, index: !noindex },
    title: fullTitle,
    twitter: {
      card: "summary_large_image",
      description,
      images: [shareImage],
      title: fullTitle,
    },
  };
}
