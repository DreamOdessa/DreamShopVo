import { ProductPrice } from "./product-price";
import { getAccountPricing } from "../../lib/account-pricing-server";
import { firstProductPhoto } from "../../lib/product-media";
import { PackageOpen } from "lucide-react";
import Image from "next/image";
import { ProductCardLink } from "./product-card-link";

import type { CatalogProduct } from "../../lib/catalog";
import { publicMediaUrl } from "../../lib/media-url";

import { AddToCartButton } from "./add-to-cart-button";
import { WishlistButton } from "./wishlist-button";
import { ProductCardPhotos } from "./product-card-photos";

type ProductCardProps = {
  eager?: boolean;
  presentation?: "standard" | "bar";
  product: CatalogProduct;
  returnPath?: string;
  wishlisted?: boolean;
};

export async function ProductCard({
  eager = false,
  presentation = "standard",
  product,
  returnPath = "/catalog",
  wishlisted = false,
}: ProductCardProps) {
  const { percent } = await getAccountPricing();
  const mainImage = firstProductPhoto(product.images, ({ sortOrder }) => sortOrder);

  const title = (
    <>
      <div className="product-card-meta">
        <span>{product.category.name}</span>
        {product.weight ? <span>{product.weight}</span> : null}
      </div>
      <h2 className="product-card-title">
        <ProductCardLink slug={product.slug} name={product.name} />
      </h2>
    </>
  );

  return (
    <article className={presentation === "bar" ? "product-card product-card--bar" : "product-card"}>
      <WishlistButton
        compact
        productId={product.id}
        productName={product.name}
        returnPath={returnPath}
        wishlisted={wishlisted}
      />
      <div className="product-card-media">
        {mainImage && product.images.length > 1 ? (
          <ProductCardPhotos eager={eager} name={product.name} photos={
            [mainImage, ...product.images.filter((photo) => photo.objectKey !== mainImage.objectKey)]
              .map((photo) => ({ src: publicMediaUrl(photo.objectKey), alt: photo.altText }))
          } />
        ) : mainImage ? (
          <Image
            alt={mainImage.altText || product.name}
            fill
            fetchPriority={eager ? "high" : "auto"}
            loading={eager ? "eager" : "lazy"}
            sizes="(max-width: 520px) 100vw, (max-width: 900px) 50vw, 25vw"
            src={publicMediaUrl(mainImage.objectKey)}
          />
        ) : (
          <div className="catalog-image-fallback">
            <PackageOpen aria-hidden size={32} strokeWidth={1.4} />
            <span>Фото готується</span>
          </div>
        )}
        {product.organic ? (
          <span className="product-card-badge">Органічний</span>
        ) : null}
        {presentation === "bar" ? <div className="product-card-bar-title">{title}</div> : null}
      </div>

      <div className="product-card-copy">
        {presentation === "standard" ? title : null}
        <div className="product-card-price-row">
          <ProductPrice price={product.price} originalPrice={product.originalPrice}
              percent={percent} excluded={product.excludeFromDiscounts} />
          {!product.inStock ? <span>Немає в наявності</span> : null}
        </div>
        <AddToCartButton
          compact
          product={{
            id: product.id,
            imageObjectKey: mainImage?.objectKey ?? null,
            inStock: product.inStock,
            name: product.name,
            price: product.price,
            excludeFromDiscounts: product.excludeFromDiscounts,
            slug: product.slug,
            stockQuantity: product.stockQuantity,
          }}
        />
      </div>
    </article>
  );
}
