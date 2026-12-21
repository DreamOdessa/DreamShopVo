import { AdminWorkspace } from "../../../admin-workspace";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { getAdminContext } from "../../../../../lib/auth/admin";
import { normalizeProductFacts, productFactsKey, productIdPattern } from "../../../../../lib/product-facts-model";
import styles from "../../appearance.module.css";
import { FactsForm } from "./facts-form";

export const metadata: Metadata = { title: "Дані на етикетці - DreamShop Admin", robots: { index: false, follow: false } };

export default async function ProductFactsPage({ params }: { params: Promise<{ productId: string }> }) {
  const { isAdmin, supabase, userId } = await getAdminContext();
  if (!userId) redirect("/auth");
  if (!isAdmin) redirect("/account");
  const { productId } = await params;
  if (!productIdPattern.test(productId)) notFound();
  const [product, settings] = await Promise.all([
    supabase.from("products").select("id,name").eq("id", productId).maybeSingle(),
    supabase.from("site_settings").select("value,is_public").eq("key", productFactsKey(productId)).maybeSingle(),
  ]);
  if (!product.data) notFound();
  return <AdminWorkspace active="catalog" title="Етикетка">
    <section className={styles.panel}>
      <Link href={`/admin/products/${productId}`}>До редагування товару</Link>
      <h1>Дані на етикетці: {product.data.name}</h1>
      {settings.error ? <p role="alert">Не вдалося завантажити дані товару.</p> :
        <FactsForm facts={normalizeProductFacts(settings.data?.value)} published={Boolean(settings.data?.is_public)} productId={productId} />}
    </section>
  </AdminWorkspace>;
}
