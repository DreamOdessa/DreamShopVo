import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AddBundleButton } from "../../../components/storefront/add-bundle-button";
import { getCatalogProductsByIds } from "../../../lib/catalog";
import { isStoreBundlesEnabled, withStorePromotions } from "../../../lib/store-promotions";
import { createPublicClient } from "../../../lib/supabase/public";
import styles from "./offers.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Разом дешевше - DreamShop",
  description: "Зберіть добірку продуктів DreamShop за вигіднішою ціною.",
};

const money = new Intl.NumberFormat("uk-UA", { style: "currency", currency: "UAH" });

export default async function OffersPage() {
  if (!isStoreBundlesEnabled()) notFound();

  const { data: offers, error } = await withStorePromotions(createPublicClient())
    .from("store_promotions")
    .select("id,label,percent,product_ids")
    .eq("kind", "bundle")
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error("Unable to load public DreamShop bundles.");

  const products = await getCatalogProductsByIds((offers ?? []).flatMap(({ product_ids }) => product_ids));
  const byId = new Map(products.map((product) => [product.id, product] as const));
  const bundles = (offers ?? []).flatMap((offer) => {
    const selection = offer.product_ids.flatMap((id) => {
      const product = byId.get(id);
      return product?.inStock && product.stockQuantity !== 0 ? [product] : [];
    });
    if (selection.length !== offer.product_ids.length || new Set(offer.product_ids).size !== selection.length) return [];
    const subtotal = selection.reduce((total, product) => total + product.price, 0);
    if (subtotal <= 0) return [];
    return [{ ...offer, selection, subtotal }];
  });

  return (
    <main className="store-main">
      <header className="catalog-heading">
        <p>Добірки DreamShop</p>
        <h1>Разом дешевше</h1>
        <span>Додайте всі товари добірки. Оформлення врахує найвигіднішу з доступних знижок.</span>
      </header>
      {bundles.length ? (
        <ul className={styles.bundles}>
          {bundles.map(({ id, label, percent, selection, subtotal }) => (
            <li className={styles.card} key={id}>
              <p className={styles.eyebrow}>Знижка {percent}% на добірку</p>
              <h2>{label}</h2>
              <ul className={styles.products}>
                {selection.map((product) => (
                  <li key={product.id}>
                    <Link href={`/product/${encodeURIComponent(product.slug)}`}>{product.name}</Link>
                    <span>{money.format(product.price)}</span>
                  </li>
                ))}
              </ul>
              <p className={styles.price}>
                <del>{money.format(subtotal)}</del>
                <strong>{money.format(subtotal - Math.round(subtotal * percent) / 100)}</strong>
              </p>
              <p>Ціна за один набір. Знижки не додаються одна до одної.</p>
              <AddBundleButton products={selection.map((product) => ({
                id: product.id,
                imageObjectKey: product.images[0]?.objectKey ?? null,
                inStock: product.inStock,
                name: product.name,
                price: product.price,
                excludeFromDiscounts: product.excludeFromDiscounts,
                slug: product.slug,
                stockQuantity: product.stockQuantity,
              }))} />
            </li>
          ))}
        </ul>
      ) : (
        <section className="cart-empty">
          <h2>Наразі немає доступних добірок</h2>
          <p>Окремі товари можна переглянути в каталозі.</p>
          <Link className="store-primary-action" href="/catalog">Перейти до каталогу</Link>
        </section>
      )}
    </main>
  );
}
