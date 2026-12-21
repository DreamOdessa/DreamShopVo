import { cache } from "react";

import { noAccountPricing, normalizeDiscountPercent, type AccountPricing } from "./account-pricing";
import { storePromotionsEnabled, withStorePromotions } from "./store-promotions";
import { createClient } from "./supabase/server";

/** Request-local only: public catalog caches contain no account pricing. */
export const getAccountPricing = cache(async (): Promise<AccountPricing> => {
  const supabase = await createClient();
  const { data: claims, error } = await supabase.auth.getClaims();
  const id = claims?.claims?.sub;
  if (error || !id) return noAccountPricing;

  const [profile, claimed] = await Promise.all([
    supabase.from("profiles").select("discount_percent").eq("id", id).maybeSingle(),
    storePromotionsEnabled()
      ? withStorePromotions(supabase).rpc("get_claimed_store_promo_codes")
      : Promise.resolve({ data: null, error: null }),
  ]);
  const personal = normalizeDiscountPercent(Number(profile.data?.discount_percent ?? 0));
  const promo = normalizeDiscountPercent(Number(claimed.data?.[0]?.percent ?? 0));
  return promo > personal
    ? { percent: promo, label: "Знижка за промокодом" }
    : { percent: personal, label: noAccountPricing.label };
});
