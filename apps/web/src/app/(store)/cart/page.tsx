import type { Metadata } from "next";

import { CartPageContent } from "../../../components/storefront/cart-page-content";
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
  try {
    const supabase = await createClient();
    const { data: claims, error } = await supabase.auth.getClaims();
    if (!error && claims?.claims?.sub) {
      const { data, error: profileError } = await supabase
        .from("profiles")
        .select("discount_percent")
        .eq("id", claims.claims.sub)
        .maybeSingle();
      if (!profileError) discountPercent = Number(data?.discount_percent ?? 0);
    }
  } catch {
    // An account lookup failure must not prevent opening a guest cart.
  }
  return (
    <main className="store-main cart-page">
      <CartPageContent discountPercent={discountPercent} />
    </main>
  );
}
