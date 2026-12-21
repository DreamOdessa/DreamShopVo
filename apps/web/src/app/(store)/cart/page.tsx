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
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  const profile = userId
    ? await supabase.from("profiles").select("discount_percent").eq("id", userId).maybeSingle()
    : null;
  return (
    <main className="store-main cart-page">
      <CartPageContent discountPercent={Number(profile?.data?.discount_percent ?? 0)} />
    </main>
  );
}
