"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminContext } from "../../../lib/auth/admin";
import { editorialClient } from "../../../lib/store-editorial";
import { parseIngredientLinks, recipePhotoKey, type RecipeProductOption } from "./recipe-input";
import type { RecipeState } from "./recipe-state";

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const fail = (message: string): RecipeState => ({ status: "error", message });
const field = (data: FormData, key: string) => {
  const value = data.get(key);
  return typeof value === "string" ? value.trim() : "";
};
const lines = (value: string) => value.split(/\r?\n/u).map((line) => line.trim()).filter(Boolean);

function invalidate() {
  revalidatePath("/admin/recipes");
  revalidatePath("/recipes");
  revalidatePath("/recipes/[recipeId]", "page");
}

export async function saveEditorial(_state: RecipeState, form: FormData): Promise<RecipeState> {
  const { isAdmin, userId, supabase } = await getAdminContext();
  if (!userId || !isAdmin) return fail("Для редагування потрібен доступ адміністратора.");

  const id = field(form, "id");
  const updatedAt = field(form, "updatedAt");
  const kind = field(form, "kind");
  const category = field(form, "categoryId");
  const title = field(form, "title");
  const description = field(form, "description");
  const ingredientsInput = field(form, "ingredients");
  const stepsInput = field(form, "steps");
  const servingTip = field(form, "servingTip");
  const linkedProducts = parseIngredientLinks(field(form, "linkedProducts"));
  const photoKey = field(form, "photoObjectKey");
  if (!linkedProducts || (photoKey && !recipePhotoKey.test(photoKey))) {
    return fail("Перевірте фото та список товарів для рецепта.");
  }
  if (linkedProducts.length) {
    const { data, error } = await supabase.from("products").select("id")
      .in("id", linkedProducts.map(({ product_id }) => product_id));
    if (error || data?.length !== linkedProducts.length) return fail("Один із товарів недоступний. Оновіть список інгредієнтів.");
  }
  if ((kind !== "recipe" && kind !== "serving") || (id && (!uuid.test(id) || !Number.isFinite(Date.parse(updatedAt)))) ||
      (category && !uuid.test(category))) return fail("Перевірте тип матеріалу та категорію.");
  if (title.length < 3 || title.length > 100 || description.length < 3 || description.length > 400 ||
      ingredientsInput.length > 3000 || stepsInput.length > 5000 || servingTip.length > 650) {
    return fail("Перевірте довжину назви, опису й тексту.");
  }
  const ingredients = lines(ingredientsInput);
  const steps = lines(stepsInput);
  if (ingredients.length > 25 || steps.length > 25) return fail("Додайте не більше 25 рядків у кожен список.");
  if (kind === "recipe" && (!steps.length || (!ingredients.length && !linkedProducts.length))) return fail("Для рецепта потрібні інгредієнти й кроки.");
  if (kind === "serving" && !servingTip) return fail("Опишіть, як подати страву або напій.");

  const values = { kind, title, description, ingredients, steps, serving_tip: servingTip,
    category_id: category || null, linked_products: linkedProducts, photo_object_key: photoKey || null, published: field(form, "published") === "yes" } as const;

  const table = editorialClient(supabase).from("store_editorial_entries");
  const query = id ? table.update(values).eq("id", id).eq("updated_at", updatedAt) : table.insert(values);
  const { data, error } = await query.select("id,updated_at").maybeSingle();
  if (error || !data) return fail("Не вдалося зберегти матеріал. Якщо його вже змінили, оновіть сторінку.");

  invalidate();
  if (!id) redirect(`/admin/recipes?entry=${data.id}&saved=new`);
  return { status: "success", message: values.published ? "Матеріал опубліковано." : "Чернетку збережено.", updatedAt: data.updated_at };
}

export async function removeEditorial(_state: RecipeState, form: FormData): Promise<RecipeState> {
  const { isAdmin, userId, supabase } = await getAdminContext();
  if (!userId || !isAdmin) return fail("Для видалення потрібен доступ адміністратора.");
  const id = field(form, "id");
  const updatedAt = field(form, "updatedAt");
  if (!uuid.test(id) || !Number.isFinite(Date.parse(updatedAt)) || form.get("confirmed") !== "yes") {
    return fail("Підтвердьте видалення матеріалу.");
  }
  const { data, error } = await editorialClient(supabase).from("store_editorial_entries")
    .delete().eq("id", id).eq("updated_at", updatedAt).select("id").maybeSingle();
  if (error || !data) return fail("Матеріал не видалено. Оновіть сторінку й повторіть спробу.");

  invalidate();
  redirect("/admin/recipes?saved=removed");
}

export async function findRecipeProducts(input: string): Promise<RecipeProductOption[]> {
  const { isAdmin, userId, supabase } = await getAdminContext();
  if (!userId || !isAdmin || typeof input !== "string") return [];
  const query = input.trim().slice(0, 80).replace(/[^\p{L}\p{N}\p{M}\s'-]+/gu, " ").replace(/\s+/g, " ").trim();
  if (query.length < 2) return [];
  const { data, error } = await supabase.from("products").select("id,name,slug")
    .eq("is_active", true).ilike("name", `%${query}%`).order("name").order("id").limit(15);
  if (error) throw new Error("Не вдалося знайти товари.");
  return data ?? [];
}
