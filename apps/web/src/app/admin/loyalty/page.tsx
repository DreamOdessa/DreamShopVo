import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getAdminContext } from "../../../lib/auth/admin";
import { parseLoyaltyTiers } from "../../../lib/loyalty";
import { loyaltyClient } from "../../../lib/supabase/loyalty";
import { AdminNavigation } from "../admin-navigation";
import { LoyaltySettingsForm } from "./settings-form";
import styles from "./loyalty.module.css";

export const metadata: Metadata = {
  title: "Програма лояльності - DreamShop Admin",
  robots: { index: false, follow: false },
};

export default async function AdminLoyaltyPage() {
  const { isAdmin, supabase, userId } = await getAdminContext();
  if (!userId) redirect("/auth?next=%2Fadmin%2Floyalty");
  if (!isAdmin) redirect("/account");
  if (process.env.DREAMSHOP_LOYALTY_ENABLED !== "1") redirect("/admin/customers");

  const { data, error } = await loyaltyClient(supabase).from("loyalty_program_settings")
    .select("enabled,tiers").eq("singleton", true).maybeSingle();
  const tiers = parseLoyaltyTiers(data?.tiers);

  return (
    <main className={styles.page}>
      <AdminNavigation active="customers" />
      <header className="admin-page-heading">
        <div>
          <p>Покупці DreamShop</p>
          <h1>Програма лояльності</h1>
          <span>Рівні залежать лише від кількості доставлених замовлень.</span>
        </div>
      </header>
      <section className={styles.panel} aria-labelledby="loyalty-settings">
        <h2 id="loyalty-settings">Налаштування рівнів</h2>
        <p>Залишайте програму прихованою, доки не визначено її переваги й умови. Налаштування не змінюють ціни або персональні знижки.</p>
        {error || !data || !tiers
          ? <p role="alert">Не вдалося завантажити налаштування. Перевірте стан бази даних.</p>
          : <LoyaltySettingsForm enabled={data.enabled} tiers={tiers} />}
      </section>
    </main>
  );
}
