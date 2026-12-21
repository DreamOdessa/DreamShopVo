"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getAdminContext } from "../../../../../lib/auth/admin";
import { normalizeProductFacts, productFactsKey, productFactKeys, productIdPattern, PRODUCT_FACTS_TAG } from "../../../../../lib/product-facts-model";
import type { AppearanceState } from "../../actions";

export async function saveProductFacts(_state: AppearanceState, data: FormData): Promise<AppearanceState> {
  const productId = data.get("productId");
  const { isAdmin, supabase, userId } = await getAdminContext();
  if (!isAdmin || !userId || typeof productId !== "string" || !productIdPattern.test(productId)) {
    return { status: "error", message: "Не вдалося підтвердити товар і доступ адміністратора." };
  }

  const { data: product, error: productError } = await supabase.from("products").select("id,slug").eq("id", productId).maybeSingle();
  if (productError || !product) return { status: "error", message: "Товар не знайдено." };

  const values = Object.fromEntries(productFactKeys.map((key) => [key, data.get(key)]));
  if (productFactKeys.some((key) => typeof values[key] !== "string" || values[key].length > 1500)) {
    return { status: "error", message: "Максимальна довжина кожного поля: 1500 символів." };
  }
  const value = normalizeProductFacts(values);
  const publish = data.get("publish") === "on" && productFactKeys.some((key) => Boolean(value[key]));
  const { error } = await supabase.from("site_settings").upsert({
    key: productFactsKey(productId), value, is_public: publish, updated_by: userId, updated_at: new Date().toISOString(),
  }, { onConflict: "key" });
  if (error) return { status: "error", message: "Дані не збережено." };
  updateTag(PRODUCT_FACTS_TAG);
  revalidatePath(`/product/${product.slug}`);
  revalidatePath(`/admin/appearance/product-facts/${productId}`);
  return { status: "success", message: publish ? "Підтверджені дані опубліковано." : "Збережено приватну чернетку." };
}
