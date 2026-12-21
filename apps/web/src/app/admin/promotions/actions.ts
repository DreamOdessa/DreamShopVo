"use server";

import { revalidatePath } from "next/cache";

import { getAdminContext } from "../../../lib/auth/admin";
import { isStoreBundlesEnabled, normalizePromoCode, storePromotionsEnabled, validPromoCode, withStorePromotions } from "../../../lib/store-promotions";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type PromotionResult = {
  message: string;
  status: "idle" | "success" | "error";
};

function getText(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function error(message: string): PromotionResult {
  return { status: "error", message };
}

function dateBoundary(text: string, end: boolean) {
  if (!text) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return undefined;
  const time = Date.parse(`${text}T00:00:00Z`);
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== text) return undefined;
  return new Date(time + (end ? 86_400_000 : 0)).toISOString();
}

export async function savePromotion(_previous: PromotionResult, form: FormData): Promise<PromotionResult> {
  if (!storePromotionsEnabled()) return error("Акції вимкнено.");
  const context = await getAdminContext();
  if (!context.isAdmin || !context.userId) return error("Недостатньо прав.");

  const kind = getText(form, "kind");
  const label = getText(form, "label");
  const rawPercent = getText(form, "percent");
  const code = normalizePromoCode(getText(form, "code"));
  const start = dateBoundary(getText(form, "start"), false);
  const term = getText(form, "term");
  const end = kind === "code" && term === "permanent" ? null : dateBoundary(getText(form, "end"), true);
  const productIds = Array.from({ length: 6 }, (_, index) => getText(form, `product${index}`)).filter(Boolean);

  if (kind !== "code" && kind !== "bundle") return error("Виберіть тип акції.");
  if (kind === "bundle" && !isStoreBundlesEnabled()) return error("Добірки поки вимкнено.");
  if (kind === "code" && term !== "temporary" && term !== "permanent") return error("Виберіть строк дії промокоду.");
  if (kind === "code" && term === "temporary" && !end) return error("Укажіть останній день дії промокоду.");
  if (label.length < 2 || label.length > 100 || !/^\d{1,3}$/.test(rawPercent) || +rawPercent < 1 || +rawPercent > 100) {
    return error("Заповніть назву та вкажіть цілий відсоток від 1 до 100.");
  }
  if (start === undefined || end === undefined || (start && end && start >= end)) {
    return error("Перевірте період дії акції.");
  }
  if (kind === "code" && !validPromoCode(code)) return error("Код має містити 6–32 латинські літери, цифри або дефіси.");
  if (kind === "bundle" && (
    productIds.length < 2 || productIds.some((id) => !UUID.test(id)) || new Set(productIds).size !== productIds.length
  )) return error("Виберіть від двох до шести різних товарів.");

  if (kind === "bundle") {
    const products = await context.supabase.from("products").select("id").in("id", productIds).eq("is_active", true);
    if (products.error || products.data.length !== productIds.length) return error("Один із товарів уже недоступний.");
  }

  const { error: saveError } = await withStorePromotions(context.supabase).from("store_promotions").insert({
    kind, label, code: kind === "code" ? code : null,
    product_ids: kind === "bundle" ? productIds : [],
    percent: +rawPercent,
    enabled: false,
    starts_at: start,
    ends_at: end,
  });

  if (saveError) return error(saveError.code === "23505" ? "Такий промокод уже існує." : "Не вдалося зберегти акцію.");
  revalidatePath("/admin/promotions");
  return { status: "success", message: "Чернетку створено. Увімкніть її окремо після перевірки умов." };
}

export async function setPromotionEnabled(_previous: PromotionResult, form: FormData): Promise<PromotionResult> {
  if (!storePromotionsEnabled()) return error("Акції вимкнено.");
  const context = await getAdminContext();
  if (!context.isAdmin || !context.userId) return error("Недостатньо прав.");
  const id = getText(form, "id");
  const enabled = getText(form, "enabled");
  if (!UUID.test(id) || (enabled !== "true" && enabled !== "false")) return error("Некоректні дані акції.");
  const query = withStorePromotions(context.supabase).from("store_promotions")
    .update({ enabled: enabled === "true" }).eq("id", id);
  const response = await (isStoreBundlesEnabled() ? query : query.eq("kind", "code"))
    .select("id").maybeSingle();
  if (response.error || !response.data) return error("Не вдалося оновити акцію.");
  revalidatePath("/admin/promotions");
  revalidatePath("/offers");
  return { status: "success", message: enabled === "true" ? "Акцію увімкнено." : "Акцію вимкнено." };
}
