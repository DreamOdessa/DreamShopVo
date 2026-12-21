import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Citrus, Coffee, Leaf } from "lucide-react";

import { getCatalogCategories, getCatalogProduct } from "../../../lib/catalog";
import { storefrontMetadata } from "../../../lib/storefront-metadata";
import styles from "../../../components/storefront/editorial.module.css";

export const metadata: Metadata = storefrontMetadata({
  path: "/recipes",
  title: "Рецепти та ідеї подачі",
  description: "Безалкогольні коктейлі, холодний чай та ідеї подачі з фруктовими чипсами й сиропами.",
});

const recipes = [
  {
    id: "lemon-sparkle",
    label: "Лимонний спритц",
    tone: "citrus",
    icon: Citrus,
    description: "Легка кислинка, тонкі бульбашки й мінімум підготовки.",
    ingredients: ["180 мл охолодженої газованої води", "10–15 мл лимонного сиропу", "1 ч. л. лимонного соку", "Лід і скибочка лимона"],
    steps: [
      "Наповніть високу склянку льодом. Додайте сироп і лимонний сік.",
      "Повільно влийте газовану воду й один раз перемішайте ложкою.",
    ],
    serving: "Зробіть надріз у свіжій скибочці лимона і закріпіть її на краю склянки.",
    products: ["syrup-лимон"],
    categories: ["syropy", "syrups"],
    categoryLabel: "Усі сиропи",
  },
  {
    id: "lemongrass-cucumber",
    label: "Огірковий фіс із лемонграсом",
    tone: "leaf",
    icon: Leaf,
    description: "Свіжий огірок і трав’яний аромат для довгої склянки з льодом.",
    ingredients: ["160 мл газованої води", "10–15 мл сиропу лемонграсу", "4 тонкі скибочки огірка", "1–2 ч. л. соку лайма", "Лід"],
    steps: [
      "Злегка притисніть три скибочки огірка ложкою в склянці. Додайте сироп, лайм та лід.",
      "Долийте газовану воду, перемішайте й спробуйте. За потреби додайте ще трохи води.",
    ],
    serving: "Згорніть останню тонку скибочку огірка і покладіть її поверх льоду.",
    products: ["syrup-лемонграс"],
    categories: ["syropy", "syrups"],
    categoryLabel: "Усі сиропи",
  },
  {
    id: "mango-iced-tea",
    label: "Холодний чай із манго",
    tone: "tea",
    icon: Coffee,
    description: "Чай без зайвої солодкості й хрумка фруктова подача.",
    ingredients: ["180 мл охолодженого чорного чаю", "1–2 ч. л. апельсинового соку", "2–3 скибочки сушеного манго", "Лід"],
    steps: [
      "Заваріть чай, дайте йому охолонути й перелийте у склянку з льодом.",
      "Додайте апельсиновий сік і перемішайте. Подавайте із сушеним манго.",
    ],
    serving: "Покладіть фруктові скибочки поруч зі склянкою, щоб вони залишилися хрумкими.",
    products: ["mango", "mango-chips"],
    categories: ["chips", "fruit-chips"],
    categoryLabel: "Фруктові чипси",
  },
] as const;

export default async function RecipesPage() {
  const productSlugs = Array.from(new Set(recipes.flatMap(({ products }) => [...products])));
  const [categories, products] = await Promise.all([
    getCatalogCategories().catch(() => []),
    Promise.all(productSlugs.map(async (slug) => {
      const product = await getCatalogProduct(slug).catch(() => null);
      return { slug, product };
    })),
  ]);

  return (
    <main className={`store-main ${styles.editorial}`}>
      <header className={`catalog-heading ${styles.intro}`}>
        <p>Журнал DreamShop</p>
        <h1>Рецепти та ідеї подачі</h1>
        <span>Три безалкогольні напої на одну порцію: з пропорціями, ідеями прикрас і товарами з каталогу.</span>
      </header>

      <nav className={styles.recipeIndex} aria-label="До рецепта">
        {recipes.map(({ id, label }, index) => (
          <a href={`#${id}`} key={id}>
            <span aria-hidden>{String(index + 1).padStart(2, "0")}</span>{label}
          </a>
        ))}
      </nav>

      <div className={styles.recipeList}>
        {recipes.map(({ id, label, description, ingredients, steps, serving, products: picks, categories: slugs, categoryLabel, tone, icon: Icon }) => {
          const product = picks.flatMap((slug) => {
            const match = products.find((entry) => entry.slug === slug)?.product;
            return match?.inStock ? [match] : [];
          })[0];
          const category = slugs.flatMap((slug) => categories.filter((entry) => entry.slug === slug))[0];
          return (
            <article className={styles.recipe} id={id} aria-labelledby={`${id}-title`} key={id}>
              <header className={`${styles.recipeHeader} ${styles[tone]}`}>
                <Icon aria-hidden="true" size={36} strokeWidth={1.5} />
                <div>
                  <h2 id={`${id}-title`}>{label}</h2>
                  <p>{description}</p>
                </div>
              </header>
              <div className={styles.recipeBody}>
                <section aria-labelledby={`${id}-ingredients`}>
                  <h3 id={`${id}-ingredients`}>Інгредієнти</h3>
                  <ul>{ingredients.map((item) => <li key={item}>{item}</li>)}</ul>
                </section>
                <section aria-labelledby={`${id}-steps`}>
                  <h3 id={`${id}-steps`}>Приготування</h3>
                  <ol>{steps.map((step) => <li key={step}>{step}</li>)}</ol>
                </section>
              </div>
              <p className={styles.serving}><strong>Ідея подачі.</strong> {serving}</p>
              <footer className={styles.pairings}>
                <span className={styles.kicker}>До цього рецепта</span>
                <div>
                  {product && (
                    <Link href={`/product/${encodeURIComponent(product.slug)}`}>{product.name}<ArrowUpRight aria-hidden size={15} /></Link>
                  )}
                  {category ? (
                    <Link href={`/catalog/${encodeURIComponent(category.slug)}?available=1`}>{categoryLabel}<ArrowUpRight aria-hidden size={15} /></Link>
                  ) : (
                    <Link href="/catalog">Переглянути каталог<ArrowUpRight aria-hidden size={15} /></Link>
                  )}
                </div>
              </footer>
            </article>
          );
        })}
      </div>
      <Link className="store-primary-action" href="/catalog">До каталогу</Link>
    </main>
  );
}
