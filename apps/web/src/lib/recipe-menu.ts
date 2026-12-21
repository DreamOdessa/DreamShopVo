import { cache } from "react";

import type { CartProduct } from "./cart";
import { getCatalogCategories, getCatalogProduct, getCatalogProductsByIds, type CatalogProduct } from "./catalog";
import { firstProductPhoto } from "./product-media";
import { getPublishedEditorialById } from "./store-editorial";

export const builtInRecipes = [
  {
    id: "lemon-sparkle",
    label: "Лимонний спритц",
    tone: "citrus",
    description: "Легка кислинка, тонкі бульбашки й мінімум підготовки.",
    ingredients: ["180 мл охолодженої газованої води", "10–15 мл лимонного сиропу", "1 ч. л. лимонного соку", "Лід і скибочка лимона"],
    steps: [
      "Наповніть високу склянку льодом. Додайте сироп і лимонний сік.",
      "Повільно влийте газовану воду й один раз перемішайте ложкою.",
    ],
    serving: "Зробіть надріз у свіжій скибочці лимона і закріпіть її на краю склянки.",
    products: ["syrup-лимон"],
    productIngredient: "10–15 мл лимонного сиропу",
    categories: ["syropy", "syrups"],
    categoryLabel: "Усі сиропи",
  },
  {
    id: "lemongrass-cucumber",
    label: "Огірковий фіс із лемонграсом",
    tone: "leaf",
    description: "Свіжий огірок і трав’яний аромат для довгої склянки з льодом.",
    ingredients: ["160 мл газованої води", "10–15 мл сиропу лемонграсу", "4 тонкі скибочки огірка", "1–2 ч. л. соку лайма", "Лід"],
    steps: [
      "Злегка притисніть три скибочки огірка ложкою в склянці. Додайте сироп, лайм та лід.",
      "Долийте газовану воду, перемішайте й спробуйте. За потреби додайте ще трохи води.",
    ],
    serving: "Згорніть останню тонку скибочку огірка і покладіть її поверх льоду.",
    products: ["syrup-лемонграс"],
    productIngredient: "10–15 мл сиропу лемонграсу",
    categories: ["syropy", "syrups"],
    categoryLabel: "Усі сиропи",
  },
  {
    id: "mango-iced-tea",
    label: "Холодний чай із манго",
    tone: "tea",
    description: "Чай без зайвої солодкості й хрумка фруктова подача.",
    ingredients: ["180 мл охолодженого чорного чаю", "1–2 ч. л. апельсинового соку", "2–3 скибочки сушеного манго", "Лід"],
    steps: [
      "Заваріть чай, дайте йому охолонути й перелийте у склянку з льодом.",
      "Додайте апельсиновий сік і перемішайте. Подавайте із сушеним манго.",
    ],
    serving: "Покладіть фруктові скибочки поруч зі склянкою, щоб вони залишилися хрумкими.",
    products: ["mango", "mango-chips"],
    productIngredient: "2–3 скибочки сушеного манго",
    categories: ["chips", "fruit-chips"],
    categoryLabel: "Фруктові чипси",
  },
] as const;

export type RecipeTone = "citrus" | "tea" | "leaf";

type RecipeDetail = {
  id: string;
  kind: "recipe" | "serving";
  title: string;
  description: string;
  ingredients: readonly string[];
  steps: readonly string[];
  serving: string;
  photoKey: string | null;
  tone: RecipeTone;
  products: { product: CartProduct; label: string | null; quantity: number }[];
  category: { slug: string; label: string } | null;
};

function cartProduct(product: CatalogProduct): CartProduct {
  const photo = firstProductPhoto(product.images, ({ sortOrder }) => sortOrder);
  return {
    id: product.id,
    imageObjectKey: photo?.objectKey ?? null,
    inStock: product.inStock,
    name: product.name,
    price: product.price,
    excludeFromDiscounts: product.excludeFromDiscounts,
    slug: product.slug,
    stockQuantity: product.stockQuantity,
  };
}

export const getRecipeDetail = cache(async (id: string): Promise<{
  recipe: RecipeDetail | null;
  failed: boolean;
  catalogFailed?: boolean;
}> => {
  const builtIn = builtInRecipes.find((entry) => entry.id === id);
  if (builtIn) {
    const [categories, matches] = await Promise.all([
      getCatalogCategories().catch(() => []),
      Promise.allSettled(builtIn.products.map((slug) => getCatalogProduct(slug))),
    ]);
    const match = matches.find((candidate) => candidate.status === "fulfilled" && candidate.value);
    const product = match?.status === "fulfilled" ? match.value : null;
    const category = categories.find(({ slug }) => builtIn.categories.some((candidate) => candidate === slug));
    return {
      recipe: {
        ...builtIn,
        kind: "recipe",
        title: builtIn.label,
        photoKey: null,
        products: product ? [{ product: cartProduct(product), label: builtIn.productIngredient, quantity: 1 }] : [],
        category: category ? { slug: category.slug, label: builtIn.categoryLabel } : null,
      },
      failed: false,
      catalogFailed: !product && matches.some((candidate) => candidate.status === "rejected"),
    };
  }

  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) return { recipe: null, failed: false };
  const { entry, failed } = await getPublishedEditorialById(id).catch(() => ({ entry: null, failed: true }));
  if (!entry) return { recipe: null, failed };

  const [categories, products] = await Promise.all([
    entry.category_id ? getCatalogCategories().catch(() => []) : [],
    getCatalogProductsByIds(entry.linked_products.map(({ product_id }) => product_id)).catch(() => null),
  ]);
  const category = categories.find(({ id: categoryId }) => categoryId === entry.category_id);
  const byId = new Map((products ?? []).map((product) => [product.id, product]));
  return {
    recipe: {
      id: entry.id,
      kind: entry.kind,
      title: entry.title,
      description: entry.description,
      ingredients: entry.ingredients,
      steps: entry.steps,
      serving: entry.serving_tip,
      photoKey: entry.photo_object_key,
      tone: entry.kind === "serving" ? "leaf" : "citrus",
      products: entry.linked_products.flatMap(({ product_id, quantity, label }) => {
        const product = byId.get(product_id);
        return product ? [{ product: cartProduct(product), quantity, label: label ?? null }] : [];
      }),
      category: category ? { slug: category.slug, label: category.name } : null,
    },
    failed: false,
    catalogFailed: products === null,
  };
});
