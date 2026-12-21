"use server";

import { revalidatePath } from "next/cache";

import { getAdminContext } from "../../../lib/auth/admin";
import { refreshCatalogCache } from "../../../lib/catalog-cache";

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
