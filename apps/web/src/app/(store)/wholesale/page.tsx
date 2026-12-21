import type { Metadata } from "next";
import Link from "next/link";
import { Coffee, GlassWater, Package } from "lucide-react";

import { getCatalogCategories } from "../../../lib/catalog";
import { storefrontMetadata } from "../../../lib/storefront-metadata";
import styles from "../../../components/storefront/editorial.module.css";
import { WholesaleDraft } from "./wholesale-draft";

export const metadata: Metadata = storefrontMetadata({
  path: "/wholesale",
  title: "Для барів, ресторанів та опту",
  description: "Асортимент DreamShop для закладів і оптових покупців. Підготуйте перелік товарів і обсягів до запиту.",
});

const audiences = [
  {
    title: "Бари",
    icon: GlassWater,
    summary: "Сиропи для різних смакових основ та прикраси для подачі напоїв.",
    categories: [["syropy", "syrups"], ["dlia-kokteiliv", "cocktail-garnish"]],
  },
  {
    title: "Ресторани й кав’ярні",
    icon: Coffee,
    summary: "Фруктові чипси для десертів, напоїв і подачі на тарілці.",
    categories: [["chips", "fruit-chips"]],
  },
  {
    title: "Оптові покупці",
    icon: Package,
    summary: "Підберіть позиції з каталогу і складіть список потрібних обсягів.",
    categories: [],
  },
];

export default async function WholesalePage() {
  const categories = await getCatalogCategories().catch(() => []);

  return (
    <main className={`store-main ${styles.editorial}`}>
      <header className={`catalog-heading ${styles.intro}`}>
        <p>DreamShop для бізнесу</p>
        <h1>Для барів, ресторанів та опту</h1>
        <span>Обирайте товари за сценарієм використання і підготуйте запит з потрібними позиціями та кількістю.</span>
      </header>

      <div className={styles.audienceGrid}>
        {audiences.map(({ title, summary, icon: Icon, categories: groups }) => {
          const matches = groups.flatMap((slugs) => {
            const category = slugs.flatMap((slug) => categories.filter((entry) => entry.slug === slug))[0];
            return category ? [category] : [];
          });
          return (
            <section className={styles.audienceCard} key={title}>
              <Icon aria-hidden="true" size={28} strokeWidth={1.5} />
              <h2>{title}</h2>
              <p>{summary}</p>
              <div className={styles.audienceLinks}>
                {matches.length ? matches.map((category) => (
                  <Link href={`/catalog/${encodeURIComponent(category.slug)}?available=1`} key={category.id}>{category.name}</Link>
                )) : (
                  <Link href="/catalog">Переглянути каталог</Link>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <section className={styles.tradeRequest} aria-labelledby="wholesale-draft-title">
        <div>
          <p className={styles.kicker}>Перед обговоренням умов</p>
          <h2 id="wholesale-draft-title">Складіть чернетку запиту</h2>
          <p>Зазначте товари й потрібні обсяги. Готовий текст можна скопіювати та надіслати зручним для вас способом. Сторінка нічого не надсилає і не створює замовлення.</p>
          <p>Ціна, мінімальна партія та терміни не фіксуються цією чернеткою.</p>
          <Link href="/recipes">Переглянути ідеї подачі</Link>
        </div>
        <WholesaleDraft />
      </section>
    </main>
  );
}
