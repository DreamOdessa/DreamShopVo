import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { storefrontMetadata } from "../../../lib/storefront-metadata";
import { getEditorialPageNumber, getPublishedEditorial } from "../../../lib/store-editorial";
import { builtInRecipes, type RecipeTone } from "../../../lib/recipe-menu";
import { RecipeImage } from "./recipe-image";
import styles from "./recipe-menu.module.css";

const recipesMetadata = storefrontMetadata({
  path: "/recipes",
  title: "Рецепти та ідеї подачі",
  description: "Безалкогольні коктейлі, холодний чай та ідеї подачі з фруктовими чипсами й сиропами.",
});

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ page?: string }> }): Promise<Metadata> {
  const { page } = await searchParams;
  return page === undefined
    ? recipesMetadata
    : { ...recipesMetadata, robots: { index: false, follow: true } };
}

export default async function RecipesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = getEditorialPageNumber((await searchParams).page);
  const published = await getPublishedEditorial(page).catch(() => ({ entries: [], hasMore: false, failed: true }));
  const cards = [
    ...published.entries.map((entry) => ({
      id: entry.id, anchor: "journal-" + entry.id, title: entry.title, kind: entry.kind,
      description: entry.description, photo: entry.photo_object_key,
      tone: (entry.kind === "serving" ? "leaf" : "citrus") as RecipeTone,
    })),
    ...(page === 1 ? builtInRecipes : []).map((entry) => ({
      id: entry.id, anchor: entry.id, title: entry.label, description: entry.description,
      kind: "recipe" as const, photo: null, tone: entry.tone,
    })),
  ];

  return (
    <main className={"store-main " + styles.menu}>
      <header className={styles.menuHeader}>
        <p className={styles.overline}>Журнал DreamShop</p>
        <h1>Рецепти та ідеї подачі</h1>
        <p className={styles.subtitle}>Напої, десерти та деталі подачі. Оберіть, що хочете приготувати.</p>
      </header>
      {published.failed ? <p role="status">Нові матеріали тимчасово недоступні. Спробуйте оновити сторінку.</p>
        : !cards.length ? <p>На цій сторінці немає матеріалів.</p> : null}
      {cards.length ? (
        <div className={styles.menuGrid}>
          {cards.map(({ id, anchor, title, kind, description, photo, tone }) => (
            <article aria-labelledby={anchor + "-title"} className={styles.menuCard} id={anchor} key={id}>
              <Link aria-labelledby={anchor + "-title"} href={"/recipes/" + encodeURIComponent(id)}>
                <RecipeImage photoKey={photo} tone={tone} />
                <div className={styles.menuCopy}>
                  <p className={styles.overline}>{kind === "serving" ? "Ідея подачі" : "Рецепт"}</p>
                  <div className={styles.cardHeading}>
                    <h2 id={anchor + "-title"}>{title}</h2>
                    <ArrowUpRight aria-hidden="true" size={20} />
                  </div>
                  <p className={styles.menuDescription}>{description}</p>
                </div>
              </Link>
            </article>
          ))}
        </div>
      ) : null}
      {page > 1 || published.hasMore ? (
        <nav className={styles.utilityLinks} aria-label="Сторінки журналу">
          {page > 1 ? <Link href={page === 2 ? "/recipes" : "/recipes?page=" + (page - 1)}>Попередня сторінка</Link> : null}
          {published.hasMore && page < 5000 ? <Link href={"/recipes?page=" + (page + 1)}>Наступна сторінка</Link> : null}
        </nav>
      ) : null}
    </main>
  );
}
