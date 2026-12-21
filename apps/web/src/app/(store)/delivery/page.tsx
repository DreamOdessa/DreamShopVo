import type { Metadata } from "next";
import Link from "next/link";

import { storefrontMetadata } from "../../../lib/storefront-metadata";
import styles from "../../../components/storefront/shop-journey.module.css";

export const metadata: Metadata = storefrontMetadata({
  path: "/delivery",
  title: "Доставка та оплата",
  description: "Доступні способи доставки та оплати в магазині DreamShop.",
});

export default function DeliveryPage() {
  return (
    <main className="store-main">
      <header className="catalog-heading">
        <p>DreamShop</p>
        <h1>Доставка та оплата</h1>
        <span>Що можна вибрати під час оформлення замовлення.</span>
      </header>
      <div className={styles.helpGrid}>
        <section aria-labelledby="delivery-options-title">
          <h2 id="delivery-options-title">Доставка</h2>
          <p>У формі замовлення можна обрати Нову пошту, адресну доставку, доставку за розкладом або таксі.</p>
          <p>Вартість доставки не входить у суму за товари. Остаточну вартість визначає перевізник після оформлення.</p>
        </section>
        <section aria-labelledby="payment-options-title">
          <h2 id="payment-options-title">Оплата</h2>
          <p>Доступні післяплата та оплата карткою при отриманні. Онлайн-оплата в магазині поки недоступна.</p>
          <p>Статус оформленого замовлення можна переглянути у <Link href="/account">своєму акаунті</Link>.</p>
        </section>
      </div>
      <Link className="store-primary-action" href="/catalog">До каталогу</Link>
    </main>
  );
}
