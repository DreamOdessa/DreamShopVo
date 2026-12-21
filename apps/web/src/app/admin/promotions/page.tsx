import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { getAdminContext } from "../../../lib/auth/admin";
import { isStoreBundlesEnabled, storePromotionsEnabled, withStorePromotions } from "../../../lib/store-promotions";
import { AdminNavigation } from "../admin-navigation";
import { PromotionForm, PromotionToggle } from "./promotion-form";

export const metadata: Metadata = {
  title: "Акції - DreamShop Admin",
  robots: { index: false, follow: false },
};

const promotionDay = new Intl.DateTimeFormat("uk-UA", { dateStyle: "medium", timeZone: "UTC" });

export default async function AdminPromotionsPage() {
  if (!storePromotionsEnabled()) notFound();
  const { supabase, userId, isAdmin } = await getAdminContext();
  if (!userId) redirect("/auth");
  if (!isAdmin) redirect("/account");
  const bundlesEnabled = isStoreBundlesEnabled();
  const offersQuery = withStorePromotions(supabase).from("store_promotions").select("*");
  const [offers, products] = await Promise.all([
    (bundlesEnabled ? offersQuery : offersQuery.eq("kind", "code")).order("created_at", { ascending: false }).limit(100),
    bundlesEnabled
      ? supabase.from("products").select("id,name").eq("is_active", true).order("name").limit(1000)
      : Promise.resolve({ data: [], error: null }),
  ]);
  return (
    <main className="admin-page">
      <AdminNavigation active="catalog" />
      <header className="admin-page-heading">
        <div>
          <p>Маркетинг</p>
          <h1>{bundlesEnabled ? "Акції та добірки" : "Промокоди"}</h1>
          <span>Магазин застосовує одну найвигіднішу знижку. Нова акція зберігається як чернетка.</span>
        </div>
      </header>
      <section className="admin-section" aria-labelledby="promotion-create">
        <h2 id="promotion-create">{bundlesEnabled ? "Нова акція" : "Новий промокод"}</h2>
        {products.error ? <p role="alert">Не вдалося завантажити товари.</p> : <PromotionForm bundlesEnabled={bundlesEnabled} products={products.data ?? []} />}
      </section>
      <section className="admin-section" aria-labelledby="promotion-list">
        <h2 id="promotion-list">{bundlesEnabled ? "Останні акції" : "Останні промокоди"}</h2>
        {offers.error ? <p role="alert">Не вдалося завантажити акції.</p> : offers.data?.length ? (
          <ul>
            {offers.data.map((offer) => (
              <li key={offer.id}>
                <h3>{offer.label} · {offer.percent}%</h3>
                <p>{offer.kind === "bundle" ? "Добірка" : `Промокод: ${offer.code}`} · {offer.enabled ? "Увімкнено" : "Вимкнено"}</p>
                {offer.kind === "code" ? <p>{offer.ends_at
                  ? "Діє до " + promotionDay.format(new Date(Date.parse(offer.ends_at) - 1)) + " включно (UTC)"
                  : "Без кінцевої дати"}</p> : null}
                <PromotionToggle enabled={offer.enabled} id={offer.id} />
              </li>
            ))}
          </ul>
        ) : <p>Ще немає акцій.</p>}
      </section>
    </main>
  );
}
