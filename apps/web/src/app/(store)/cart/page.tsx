import type { Metadata } from "next";

import { CartPageContent } from "../../../components/storefront/cart-page-content";
import { storePromotionsEnabled, withStorePromotions } from "../../../lib/store-promotions";
import { createClient } from "../../../lib/supabase/server";

export const metadata: Metadata = {
  title: "Кошик - DreamShop",
  robots: {
    follow: false,
    index: false,
  },
};

export default async function CartPage() {
  let discountPercent = 0;
  let discountLabel: string | undefined;
  try {
    const supabase = await createClient();
    const { data: claims, error } = await supabase.auth.getClaims();
    if (!error && claims?.claims?.sub) {
      const [profile, claimed] = await Promise.all([
        supabase.from("profiles").select("discount_percent").eq("id", claims.claims.sub).maybeSingle(),
        storePromotionsEnabled()
          ? withStorePromotions(supabase).rpc("get_claimed_store_promo_codes")
          : Promise.resolve({ data: null, error: null }),
      ]);
      if (!profile.error) discountPercent = Number(profile.data?.discount_percent ?? 0);
      if (!claimed.error) {
        const best = claimed.data?.[0];
        if (best && best.percent > discountPercent) {
          discountPercent = best.percent;
          discountLabel = "Знижка за промокодом";
        }
      }
    }
  } catch {
    // An account lookup failure must not prevent opening a guest cart.
  }
  return (
    <main className="store-main cart-page">
      <CartPageContent discountPercent={discountPercent} discountLabel={discountLabel} />
    </main>
  );
}
