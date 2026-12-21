import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";

import { publicMediaUrl } from "../../../../lib/media-url";
import { getRecipeDetail } from "../../../../lib/recipe-menu";
import { storefrontMetadata } from "../../../../lib/storefront-metadata";
import { RecipeImage } from "../recipe-image";
import styles from "../recipe-menu.module.css";
import { RecipeCartButton } from "./recipe-cart-button";

type RecipeProps = { params: Promise<{ recipeId: string }> };

export async function generateMetadata({ params }: RecipeProps): Promise<Metadata> {
  const { recipeId } = await params;
  const { recipe } = await getRecipeDetail(recipeId);
  if (!recipe) return { alternates: { canonical: null }, robots: { index: false, follow: false }, title: "Рецепт недоступний - DreamShop" };
  return storefrontMetadata({
    path: "/recipes/" + encodeURIComponent(recipe.id),
    title: recipe.title,
    description: recipe.description,
    image: recipe.photoKey ? { alt: recipe.title, url: publicMediaUrl(recipe.photoKey) } : undefined,
  });
}

const normalized = (text: string) => text.trim().toLocaleLowerCase("uk-UA");

export default async function RecipePage({ params }: RecipeProps) {
  const { recipeId } = await params;
  const { recipe, failed, catalogFailed } = await getRecipeDetail(recipeId);
  if (!recipe) {
    if (!failed) notFound();
    return (
      <main className={"store-main " + styles.menu}>
        <h1>Не вдалося завантажити рецепт</h1>
        <p role="status">Спробуйте оновити сторінку або перегляньте інші матеріали.</p>
        <Link href="/recipes">До меню рецептів</Link>
      </main>
    );
  }

  const linkedLabels = new Set(recipe.products.map(({ label }) => label ? normalized(label) : ""));
  const textIngredients = recipe.ingredients.filter((item) => !linkedLabels.has(normalized(item)));
  return (
    <main className={"store-main " + styles.menu}>
      <div className={styles.utilityLinks}>
        <Link href="/recipes"><ArrowLeft aria-hidden="true" size={17} /> До меню рецептів</Link>
      </div>
      <article aria-labelledby="recipe-title" className={styles.detail}>
        <header className={styles.detailHeader}>
          <RecipeImage detail photoKey={recipe.photoKey} tone={recipe.tone} />
          <div className={styles.detailIntro}>
            <p className={styles.overline}>{recipe.kind === "serving" ? "Ідея подачі" : "Рецепт DreamShop"}</p>
            <h1 id="recipe-title">{recipe.title}</h1>
            <p>{recipe.description}</p>
          </div>
        </header>
        <div className={styles.detailBody}>
          {recipe.ingredients.length || recipe.products.length ? (
            <section aria-labelledby="recipe-ingredients">
              <h2 id="recipe-ingredients">Інгредієнти</h2>
              {textIngredients.length ? <ul>{textIngredients.map((item, index) => <li key={index}>{item}</li>)}</ul> : null}
              {recipe.products.length ? (
                <ul className={styles.productList}>
                  {recipe.products.map(({ product, label, quantity }) => (
                    <li key={product.id}>
                      {label && normalized(label) !== normalized(product.name) ? <span>{label}</span> : null}
                      <Link href={"/product/" + encodeURIComponent(product.slug)}>
                        {product.name}<ArrowUpRight aria-hidden="true" size={14} />
                      </Link>
                      <small>{product.inStock ? "Для замовлення: " + quantity + " шт." : "Немає в наявності"}</small>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}
          {recipe.steps.length ? (
            <section aria-labelledby="recipe-method">
              <h2 id="recipe-method">Приготування</h2>
              <ol>{recipe.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
            </section>
          ) : null}
        </div>
        {recipe.serving ? (
          <section aria-labelledby="recipe-serving" className={styles.serving}>
            <h2 id="recipe-serving">Подача</h2>
            <p>{recipe.serving}</p>
          </section>
        ) : null}
        {catalogFailed ? <p role="status">Не вдалося перевірити наявність товарів. Спробуйте оновити сторінку.</p> : null}
        {recipe.products.length ? (
          <RecipeCartButton additions={recipe.products.map(({ product, quantity }) => ({ product, quantity }))} />
        ) : null}
        <div className={styles.utilityLinks}>
          {recipe.category ? (
            <Link href={"/catalog/" + encodeURIComponent(recipe.category.slug) + "?available=1"}>
              {recipe.category.label}<ArrowUpRight aria-hidden="true" size={15} />
            </Link>
          ) : (
            <Link href="/catalog">Переглянути каталог<ArrowUpRight aria-hidden="true" size={15} /></Link>
          )}
        </div>
      </article>
    </main>
  );
}
