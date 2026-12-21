export const recipePhotoKey = /^categories\/\d{4}\/(?:0[1-9]|1[0-2])\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(?:jpg|png|webp|avif)$/i;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export type IngredientLink = { product_id: string; quantity: number; label?: string };
export type RecipeProductOption = { id: string; name: string; slug: string };

export function parseIngredientLinks(value: string): IngredientLink[] | null {
  if (value.length > 12000) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(value || "[]"); } catch { return null; }
  if (!Array.isArray(parsed) || parsed.length > 25) return null;
  const result: IngredientLink[] = [];
  const seen = new Set<string>();
  for (const entry of parsed) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry) ||
        Object.keys(entry).some((key) => !["product_id", "quantity", "label"].includes(key)) ||
        typeof entry.product_id !== "string" || !uuid.test(entry.product_id) ||
        !Number.isInteger(entry.quantity) || entry.quantity < 1 || entry.quantity > 99 ||
        (entry.label !== undefined && (typeof entry.label !== "string" || entry.label.trim().length > 160))) return null;
    const productId = entry.product_id.toLowerCase();
    if (seen.has(productId)) return null;
    seen.add(productId);
    const label = entry.label?.trim();
    result.push({ product_id: productId, quantity: entry.quantity, ...(label ? { label } : {}) });
  }
  return result;
}
