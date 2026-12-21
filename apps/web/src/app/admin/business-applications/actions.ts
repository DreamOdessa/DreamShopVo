"use server";

import { revalidatePath } from "next/cache";
import { getAdminContext } from "../../../lib/auth/admin";
import { businessApplicationId, type BusinessFormState } from "../../../lib/business/application";

export async function moderateBusinessApplication(_state: BusinessFormState, form: FormData): Promise<BusinessFormState> {
  const { isAdmin, supabase } = await getAdminContext();
  if (!isAdmin) return { status: "error", message: "Для модерації потрібен доступ адміністратора." };

  const id = form.get("id");
  const decision = form.get("decision");
  const rawPercent = form.get("percent");
  const rawNote = form.get("note");
  const note = typeof rawNote === "string" ? rawNote.trim() : "";
  if (typeof id !== "string" || !businessApplicationId.test(id) || (decision !== "approved" && decision !== "rejected")) {
    return { status: "error", message: "Невідома заявка або дія." };
  }
  if (note.length > 1000) return { status: "error", message: "Скоротіть коментар до 1 000 символів." };
  if (decision === "approved" && (typeof rawPercent !== "string" || !/^(?:[1-9][0-9]?|100)$/.test(rawPercent))) {
    return { status: "error", message: "Вкажіть цілий відсоток знижки від 1 до 100." };
  }

  const { error } = await supabase.rpc("moderate_business_application", {
    application_id: id,
    decision,
    percent: decision === "approved" ? Number(rawPercent) : null,
    note: note || null,
  });
  if (error) return { status: "error", message: "Рішення не збережено. Оновіть сторінку, щоб перевірити стан заявки." };

  revalidatePath("/admin/business-applications");
  revalidatePath("/wholesale");
  return {
    status: "success",
    message: decision === "approved" ? "Заявку схвалено." : "Заявку відхилено.",
  };
}
