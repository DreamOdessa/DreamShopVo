"use server";

import { revalidatePath } from "next/cache";

import { getAdminContext } from "../../../lib/auth/admin";
import { parseLoyaltySettings } from "../../../lib/loyalty";
import { loyaltyClient } from "../../../lib/supabase/loyalty";

export type LoyaltyFormState = { status: "idle" | "success" | "error"; message: string };

export async function saveLoyaltySettings(
  _previous: LoyaltyFormState,
  form: FormData,
): Promise<LoyaltyFormState> {
  const { isAdmin, supabase, userId } = await getAdminContext();
  if (!userId || !isAdmin) return { status: "error", message: "Потрібен доступ адміністратора." };

  if (process.env.DREAMSHOP_LOYALTY_ENABLED !== "1") {
    return { status: "error", message: "Програма лояльності вимкнена." };
  }

  const settings = parseLoyaltySettings(form);
  if (!settings) {
    return { status: "error", message: "Заповніть кожен доданий рівень і вкажіть різні пороги від меншого до більшого." };
  }

  const { data, error } = await loyaltyClient(supabase).from("loyalty_program_settings")
    .update(settings).eq("singleton", true).select("singleton").maybeSingle();

  if (!data || error) return { status: "error", message: "Не вдалося зберегти програму." };
  revalidatePath("/admin/loyalty");
  revalidatePath("/account");
  return { status: "success", message: "Налаштування програми збережено." };
}
