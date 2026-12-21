"use server";

import { revalidatePath } from "next/cache";

import { normalizePromoCode, storePromotionsEnabled, validPromoCode, withStorePromotions } from "../../lib/store-promotions";
import { createClient } from "../../lib/supabase/server";

export type ClaimPromoState = { status: "idle" | "success" | "error"; message: string };

export async function claimPromoCode(_previous: ClaimPromoState, formData: FormData): Promise<ClaimPromoState> {
  if (!storePromotionsEnabled()) return { status: "error", message: "Промокоди поки недоступні." };
  const input = formData.get("promoCode");
  const code = typeof input === "string" && input.length <= 64 ? normalizePromoCode(input) : "";
  if (!validPromoCode(code)) return { status: "error", message: "Введіть від 6 до 32 латинських літер, цифр або дефісів." };

  const supabase = await createClient();
  const { data: claims, error: authError } = await supabase.auth.getClaims();
  if (authError || !claims?.claims?.sub) {
    return { status: "error", message: "Увійдіть в акаунт, щоб зберегти промокод." };
  }

  const { data, error } = await withStorePromotions(supabase).rpc("claim_store_promo_code", { p_code: code });
  if (error) return { status: "error", message: "Не вдалося перевірити промокод. Спробуйте пізніше." };
  if (!data?.[0]) return { status: "error", message: "Промокод недійсний або тимчасово недоступний." };

  revalidatePath("/account");
  revalidatePath("/cart");
  revalidatePath("/checkout");
  return { status: "success", message: `Промокод збережено: знижка ${data[0].percent}% на товари.` };
}
