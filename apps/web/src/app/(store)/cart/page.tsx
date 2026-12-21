import type { Metadata } from "next";

import { CartPageContent } from "../../../components/storefront/cart-page-content";
import { getAccountPricing } from "../../../lib/account-pricing-server";

export const metadata: Metadata = {
  title: "Кошик - DreamShop",
  robots: {
    follow: false,
    index: false,
  },
};

export default async function CartPage() {
  const pricing = await getAccountPricing();
  return (
    <main className="store-main cart-page">
      <CartPageContent discountPercent={pricing.percent} discountLabel={pricing.label} />
    </main>
  );
}
