import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getAdminContext } from "../../../lib/auth/admin";
import { getHomeAppearance } from "../../../lib/home-appearance";
import { HomeAppearanceForm } from "./home-appearance-form";
import { AdminNavigation } from "../admin-navigation";
import { ShowcaseForm } from "./showcase-form";
import styles from "./appearance.module.css";

export const metadata: Metadata = {
  title: "Оформлення магазину - DreamShop Admin",
  robots: { index: false, follow: false },
};

export default async function AppearancePage() {
  const { isAdmin, supabase, userId } = await getAdminContext();
  if (!userId) redirect("/auth");
  if (!isAdmin) redirect("/account");

  const [categoriesResult, popularResult, appearance] = await Promise.all([
    supabase.from("categories").select("id,name,is_active,show_in_showcase,sort_order")
      .order("sort_order").order("name"),
    supabase.from("products").select("id,name,is_active").eq("is_popular", true)
      .order("sort_order").order("name").limit(20),
    getHomeAppearance(),
  ]);

  return (
    <main className={styles.page}>
      <AdminNavigation active="catalog" />
      <header className="admin-page-heading">
        <div>
          <p>Вітрина DreamShop</p>
          <h1>Оформлення магазину</h1>
          <span>Керуйте добірками на головній без змін у коді.</span>
        </div>
        <Link href="/">Переглянути головну</Link>
      </header>
      <section className={styles.panel} aria-labelledby="admin-home-appearance">
        <h2 id="admin-home-appearance">Перший екран і секції</h2>
        <HomeAppearanceForm settings={appearance} />
      </section>
      <section className={styles.panel} aria-labelledby="admin-showcase">
        <h2 id="admin-showcase">Категорії вітрини</h2>
        <p>Менше число означає вищу позицію в каталозі й на головній. Неактивні та порожні категорії не показуються у вітрині.</p>
        {categoriesResult.error ? <p role="alert">Не вдалося завантажити категорії.</p> :
          categoriesResult.data?.length ? (
          <ul className={styles.list}>
            {categoriesResult.data.map((category) => (
              <li key={category.id} className={styles.row}>
                <div>
                  <Link href={`/admin/categories/${category.id}`}>{category.name}</Link>
                  <small>{category.is_active ? "Активна" : "Прихована в каталозі"}</small>
                </div>
                <ShowcaseForm category={category} />
              </li>
            ))}
          </ul>
        ) : <p>У каталозі ще немає категорій.</p>}
      </section>
      <section className={styles.panel} aria-labelledby="admin-popular">
        <h2 id="admin-popular">Популярні товари</h2>
        {popularResult.error ? <p role="alert">Не вдалося завантажити популярні товари.</p> :
          popularResult.data?.length ? (
          <ul className={styles.productList}>
            {popularResult.data.map((product) => (
              <li key={product.id}>
                <Link href={`/admin/products/${product.id}`}>{product.name}</Link>
                {!product.is_active && <small>Прихований</small>}
              </li>
            ))}
          </ul>
        ) : <p>Ще немає позначених товарів.</p>}
        <Link href="/admin">Перейти до каталогу керування</Link>
      </section>
    </main>
  );
}
