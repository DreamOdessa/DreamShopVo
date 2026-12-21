import { ProductPrice } from "../../../../components/storefront/product-price";
import { discountedUnitPrice } from "../../../../lib/account-pricing";
import { getAccountPricing } from "../../../../lib/account-pricing-server";
import { ProductCommunity } from "../../../../components/community/product-community";
import { getProductFacts } from "../../../../lib/product-facts";
import { productFactKeys, productFactLabels } from "../../../../lib/product-facts-model";
import { RecentlyViewed } from "../../../../components/storefront/recently-viewed";
import { firstProductPhoto } from "../../../../lib/product-media";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AddToCartButton } from "../../../../components/storefront/add-to-cart-button";
import { ProductCard } from "../../../../components/storefront/product-card";
import { ProductGallery } from "../../../../components/storefront/product-gallery";
import {
  getCatalogProduct,
  getRelatedCatalogProducts,
} from "../../../../lib/catalog";
import { getCanonicalSiteUrl } from "../../../../lib/env";
import { publicMediaUrl } from "../../../../lib/media-url";
import { storefrontMetadata } from "../../../../lib/storefront-metadata";
import { WishlistButton } from "../../../../components/storefront/wishlist-button";

type ProductPageProps = {
  params: Promise<{ productSlug: string }>;
};

function descriptionText(description: string, name: string) {
  const normalized = description.trim().replace(/\s+/g, " ");

  return normalized || `${name} у каталозі DreamShop.`;
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { productSlug } = await params;
  const product = await getCatalogProduct(productSlug);

  if (!product) {
    return {
      alternates: { canonical: null },
      robots: { index: false, follow: false },
      title: "Товар не знайдено - DreamShop",
    };
  }

  const mainImage = product.images[0];

  return storefrontMetadata({
    path: `/product/${product.slug}`,
    title: product.name,
    description: descriptionText(product.description, product.name),
    image: mainImage
      ? {
          alt: mainImage.altText || product.name,
          url: publicMediaUrl(mainImage.objectKey),
        }
      : undefined,
  });
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { productSlug } = await params;
  const product = await getCatalogProduct(productSlug);

  if (!product) {
    notFound();
  }

  const [relatedProducts, facts, pricing] = await Promise.all([
    getRelatedCatalogProducts(product.category.id, product.id),
    getProductFacts(product.id),
    getAccountPricing(),
  ]);
  const shownFacts = productFactKeys.filter((key) => facts[key]);
  const siteUrl = getCanonicalSiteUrl();
  const productUrl = `${siteUrl}/product/${product.slug}`;
  const categoryUrl = `${siteUrl}/catalog/${product.category.slug}`;
  const schema = {
    "@context": "https://schema.org",
    "@type": "Product",
    category: product.category.name,
    description: descriptionText(product.description, product.name),
    image: product.images.map(({ objectKey }) => publicMediaUrl(objectKey)),
    name: product.name,
    offers: {
      "@type": "Offer",
      availability: product.inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      price: product.price,
      priceCurrency: "UAH",
      url: productUrl,
    },
    url: productUrl,
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        item: `${siteUrl}/catalog`,
        name: "Каталог",
        position: 1,
      },
      {
        "@type": "ListItem",
        item: categoryUrl,
        name: product.category.name,
        position: 2,
      },
      {
        "@type": "ListItem",
        item: productUrl,
        name: product.name,
        position: 3,
      },
    ],
  };

  return (
    <main className="store-main">
      <nav className="store-breadcrumbs" aria-label="Навігаційний ланцюжок">
        <Link href="/catalog">Каталог</Link>
        <span aria-hidden>/</span>
        <Link href={`/catalog/${product.category.slug}`}>
          {product.category.name}
        </Link>
        <span aria-hidden>/</span>
        <span>{product.name}</span>
      </nav>

      <div className="product-detail">
        <ProductGallery
          images={product.images.map((image) => ({
            altText: image.altText,
            url: publicMediaUrl(image.objectKey),
          }))}
          productName={product.name}
          productSlug={product.slug}
        />

        <section className="product-detail-copy" aria-labelledby="product-title">
          <p>{product.category.name}</p>
          <h1 id="product-title">{product.name}</h1>

          <div className="product-purchase-panel">
            <div className="product-detail-price">
              <ProductPrice price={product.price} originalPrice={product.originalPrice}
                percent={pricing.percent} excluded={product.excludeFromDiscounts} />
            </div>

            <div className="product-detail-statuses">
              <span
                className={
                  product.inStock
                    ? "product-stock product-stock-active"
                    : "product-stock"
                }
              >
                {product.inStock ? "У наявності" : "Немає в наявності"}
              </span>
              {product.inStock &&
              product.stockQuantity !== null &&
              product.stockQuantity <= 5 ? (
                <span>Залишилось: {product.stockQuantity}</span>
              ) : null}
              {product.organic ? <span>Органічний</span> : null}
              {product.weight ? <span>{product.weight}</span> : null}
            </div>

            <div className="product-detail-actions">
              {product.inStock ? <AddToCartButton
                mobileDock
                displayPrice={discountedUnitPrice(product.price, pricing.percent, product.excludeFromDiscounts)}
                product={{
                  id: product.id,
                  imageObjectKey:
                    firstProductPhoto(product.images, ({ sortOrder }) => sortOrder)?.objectKey ?? null,
                  inStock: product.inStock,
                  name: product.name,
                  price: product.price,
                  excludeFromDiscounts: product.excludeFromDiscounts,
                  slug: product.slug,
                  stockQuantity: product.stockQuantity,
                }}
              /> : null}
              <WishlistButton
                productId={product.id}
                productName={product.name}
                returnPath={`/product/${product.slug}`}
                wishlisted={false}
              />
            </div>
          </div>

          {product.ingredients.length ? (
            <details className="product-detail-description product-detail-disclosure" open>
              <summary><h2>Склад</h2></summary>
              <ul>{product.ingredients.map((ingredient, index) => <li key={`${index}:${ingredient}`}>{ingredient}</li>)}</ul>
            </details>
          ) : null}
          {shownFacts.map((key) => (
            <div className="product-detail-description" key={key}>
              <h2>{productFactLabels[key]}</h2>
              <p style={{ whiteSpace: "pre-line" }}>{facts[key]}</p>
            </div>
          ))}
          {product.description ? (
            <div className="product-detail-description">
              <h2>Про товар</h2>
              <p>{product.description}</p>
            </div>
          ) : null}
          <details className="product-detail-description product-detail-disclosure">
            <summary><h2>Доставка та оплата</h2></summary>
            <p>Доступні способи доставки й оплати можна переглянути перед підтвердженням замовлення.</p>
            <Link href="/delivery">Умови доставки й оплати</Link>
          </details>
        </section>
      </div>

      {relatedProducts.length ? (
        <section className="catalog-section" aria-labelledby="related-products">
          <div className="catalog-section-heading">
            <h2 id="related-products">Схожі товари</h2>
          </div>
          <div className="product-card-grid">
            {relatedProducts.map((relatedProduct) => (
              <ProductCard
                key={relatedProduct.id}
                product={relatedProduct}
                returnPath={`/product/${product.slug}`}
                wishlisted={false}
              />
            ))}
          </div>
        </section>
      ) : null}

      <ProductCommunity productId={product.id} productSlug={product.slug} inStock={product.inStock} />
      <RecentlyViewed key={product.slug} current={{ name: product.name, slug: product.slug }} />
      <script
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
        }}
        type="application/ld+json"
      />
      <script
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbSchema).replace(/</g, "\\u003c"),
        }}
        type="application/ld+json"
      />
    </main>
  );
}
