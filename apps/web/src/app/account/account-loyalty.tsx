import { Award } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";

import { loyaltyProgress, parseLoyaltyTiers } from "../../lib/loyalty";
import type { Database } from "../../lib/supabase/database.types";
import { loyaltyClient } from "../../lib/supabase/loyalty";
import styles from "./account-loyalty.module.css";

export async function AccountLoyalty({ supabase, userId }: { supabase: SupabaseClient<Database>; userId: string }) {
  if (process.env.DREAMSHOP_LOYALTY_ENABLED !== "1" && process.env.NEXT_PUBLIC_E2E_MOCK !== "1") return null;
  const { data, error } = await loyaltyClient(supabase).from("loyalty_program_settings")
    .select("enabled,tiers").eq("singleton", true).eq("enabled", true).maybeSingle();
  const tiers = parseLoyaltyTiers(data?.tiers);
  if (error || !data?.enabled || !tiers?.length) return null;

  const { count, error: countError } = await supabase.from("orders")
    .select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "delivered");
  const progress = count === null || countError ? null : loyaltyProgress(tiers, count);

  return (
    <section className={styles.card} aria-labelledby="account-loyalty-title">
      <h2 id="account-loyalty-title"><Award aria-hidden size={24} /> Програма лояльності</h2>
      {progress ? (
        <>
          <p>Доставлені замовлення: <strong>{count}</strong></p>
          {progress.current && <p>Ваш рівень: <strong>{progress.current.name}</strong></p>}
          {progress.current && <p className={styles.benefit}>{progress.current.benefit}</p>}
          {progress.next && <p>До рівня «{progress.next.name}»: <strong>{progress.next.orders - (count ?? 0)}</strong> замовлень.</p>}
        </>
      ) : <p>Не вдалося завантажити ваш прогрес.</p>}
      <details>
        <summary>Рівні та умови</summary>
        <ol>
          {tiers.map((tier) => (
            <li key={tier.orders}>
              <strong>{tier.name}</strong> · від {tier.orders} доставлених замовлень
              <p className={styles.benefit}>{tier.benefit}</p>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
