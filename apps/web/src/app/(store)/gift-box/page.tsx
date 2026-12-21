import Link from "next/link";

import { GiftBuilder } from "../../../components/storefront/gift-builder";
import { getCatalogProducts } from "../../../lib/catalog";
import { firstProductPhoto } from "../../../lib/product-media";
import { storefrontMetadata } from "../../../lib/storefront-metadata";

export const metadata = storefrontMetadata({
  path: "/gift-box",
  title: "Зібрати подарункову добірку",
  description: "Оберіть товари DreamShop для своєї подарункової добірки.",
});

export default async function GiftBoxPage() {
  const products = (await getCatalogProducts()).filter((product) => product.inStock).slice(0, 60);
  return (
    <main className="store-main">
      <header className="catalog-heading">
        <p>DreamShop</p>
        <h1>Зібрати подарункову добірку</h1>
        <span>Виберіть від двох до шести різних товарів. Кожен потрапить до кошика окремою позицією за ціною каталогу.</span>
      </header>
      {products.length ? (
        <GiftBuilder entries={products.map((product) => ({
          category: product.category.name,
          product: {
            id: product.id,
            imageObjectKey: firstProductPhoto(product.images, ({ sortOrder }) => sortOrder)?.objectKey ?? null,
            inStock: product.inStock,
            name: product.name,
            price: product.price,
            slug: product.slug,
            stockQuantity: product.stockQuantity,
          },
        }))} />
      ) : <p>Зараз немає доступних товарів. <Link href="/catalog">Переглянути каталог</Link>.</p>}
    </main>
  );
}
