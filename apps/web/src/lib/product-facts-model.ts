export const PRODUCT_FACTS_TAG = "dreamshop-product-facts";
export const productIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const productFactsKey = (id: string) => `product.facts.${id.toLowerCase()}`;
export const productFactLabels = {
  allergens: "Алергени",
  nutrition: "Поживна цінність",
  storage: "Умови зберігання",
  serving: "Поради щодо використання",
} as const;

export type ProductFactKey = keyof typeof productFactLabels;
export const productFactKeys = Object.keys(productFactLabels) as ProductFactKey[];
export type ProductFacts = Record<ProductFactKey, string>;

export function normalizeProductFacts(value: unknown): ProductFacts {
  const object = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return Object.fromEntries(productFactKeys.map((key) => [
    key, typeof object[key] === "string" ? object[key].trim().slice(0, 1500) : "",
  ])) as ProductFacts;
}
