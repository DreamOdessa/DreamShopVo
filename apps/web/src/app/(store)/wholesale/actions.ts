"use server";

import { revalidatePath } from "next/cache";
import { getAdminContext } from "../../../lib/auth/admin";
import { parseBusinessApplication, type BusinessFormState } from "../../../lib/business/application";

export async function submitBusinessApplication(_state: BusinessFormState, form: FormData): Promise<BusinessFormState> {
  const { isAdmin, userId, supabase } = await getAdminContext();
  if (!userId) return { status: "error", message: "Увійдіть, щоб подати заявку." };
  if (isAdmin) return { status: "error", message: "Заявку потрібно подавати з акаунта покупця." };
  const { fields, error, values } = parseBusinessApplication(form);
  if (!fields) return { status: "error", message: error ?? "Перевірте поля заявки.", values };

  const { error: submitError } = await supabase.rpc("submit_business_application", { fields });
  if (submitError) return {
    status: "error",
    message: submitError.code === "23505"
      ? "У вас вже є активна заявка. Оновіть сторінку, щоб побачити її статус."
      : "Не вдалося надіслати заявку. Спробуйте ще раз.",
    values,
  };

  revalidatePath("/wholesale");
  revalidatePath("/admin/business-applications");
  return { status: "success", message: "Заявку надіслано на розгляд." };
}
