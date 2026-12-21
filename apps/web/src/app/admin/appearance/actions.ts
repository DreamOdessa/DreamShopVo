"use server";

import { revalidatePath, updateTag } from "next/cache";

import { getAdminContext } from "../../../lib/auth/admin";
import { refreshCatalogCache } from "../../../lib/catalog-cache";
import { HOME_APPEARANCE_KEY, HOME_APPEARANCE_TAG, homeSections, normalizeHomeAppearance } from "../../../lib/home-appearance-model";

export type AppearanceState = { status: "idle" | "success" | "error"; message: string };

const categoryIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function saveShowcaseCategory(
  _state: AppearanceState,
  data: FormData,
): Promise<AppearanceState> {
  const id = data.get("categoryId");
  const order = data.get("sortOrder");
  if (typeof id !== "string" || !categoryIdPattern.test(id) ||
      typeof order !== "string" || !/^\d{1,6}$/.test(order)) {
    return { status: "error", message: "Перевірте категорію та порядок від 0 до 999999." };
  }

  const { isAdmin, supabase, userId } = await getAdminContext();
  if (!userId || !isAdmin) {
    return { status: "error", message: "Для зміни вітрини потрібен доступ адміністратора." };
  }

  const { data: updated, error } = await supabase
    .from("categories")
    .update({ show_in_showcase: data.get("showOnHome") === "on", sort_order: Number(order) })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error || !updated) {
    return { status: "error", message: "Категорію не збережено. Спробуйте ще раз." };
  }

  refreshCatalogCache();
  revalidatePath("/admin/appearance");
  revalidatePath("/admin");
  revalidatePath(`/admin/categories/${id}`);
  return { status: "success", message: "Налаштування категорії збережено." };
}

export async function saveHomeAppearance(
  _state: AppearanceState,
  data: FormData,
): Promise<AppearanceState> {
  const { isAdmin, supabase, userId } = await getAdminContext();
  if (!userId || !isAdmin) {
    return { status: "error", message: "Для зміни головної потрібен доступ адміністратора." };
  }

  const keys = ["eyebrow", "title", "description", "announcement", "announcementLink"] as const;
  const values = Object.fromEntries(keys.map((key) => [key, data.get(key)]));
  const ordered = homeSections.map((key) => ({ key, value: data.get(`order.${key}`) }));
  if (ordered.some(({ value }) => typeof value !== "string" || !/^\d$/.test(value) || Number(value) < 1 || Number(value) > homeSections.length) ||
      new Set(ordered.map(({ value }) => value)).size !== homeSections.length ||
      typeof values.title !== "string" || !values.title.trim()) {
    return { status: "error", message: `Вкажіть заголовок і різні позиції від 1 до ${homeSections.length} для кожної секції.` };
  }
  const value = normalizeHomeAppearance({
    ...values,
    order: ordered.sort((a, b) => Number(a.value) - Number(b.value)).map(({ key }) => key),
    hidden: homeSections.filter((key) => key !== "announcement" && data.get(`show.${key}`) !== "on"),
  });
  const { error } = await supabase.from("site_settings").upsert({
    key: HOME_APPEARANCE_KEY, value, is_public: true, updated_by: userId, updated_at: new Date().toISOString(),
  }, { onConflict: "key" });
  if (error) return { status: "error", message: "Налаштування не збережено. Спробуйте ще раз." };
  updateTag(HOME_APPEARANCE_TAG);
  revalidatePath("/");
  revalidatePath("/admin/appearance");
  return { status: "success", message: "Оформлення головної збережено." };
}
