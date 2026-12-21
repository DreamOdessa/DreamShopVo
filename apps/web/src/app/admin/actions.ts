"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getAdminContext } from "../../lib/auth/admin";
import { refreshCatalogCache } from "../../lib/catalog-cache";
import { getApiUrl } from "../../lib/env";

import type { AdminActionState } from "./action-state";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type CategoryValues = {
  description: string;
  is_active: boolean;
  name: string;
  show_in_showcase: boolean;
  slug: string;
  sort_order: number;
};

type ProductValues = {
  category_id: string;
  description: string;
  exclude_from_discounts?: boolean;
  ingredients: string[];
  in_stock: boolean;
  is_active: boolean;
  is_popular: boolean;
  name: string;
  organic: boolean;
  original_price: number | null;
  price: number;
  slug: string;
  sort_order: number;
  stock_quantity: number | null;
  weight: string | null;
};

type ValidatedValues<T> =
  | { error: AdminActionState; values?: never }
  | { error?: never; values: T };

function stringValue(formData: FormData, name: string) {
  const value = formData.get(name);

  return typeof value === "string" ? value.trim() : "";
}

function normalizedText(formData: FormData, name: string) {
  return stringValue(formData, name).replace(/\s+/g, " ");
}

function checkboxValue(formData: FormData, name: string) {
  return formData.get(name) === "on";
}

function numericValue(value: string) {
  if (!value) {
    return null;
  }

  const parsed = Number(value.replace(",", "."));

  return Number.isFinite(parsed) ? parsed : null;
}

function errorState(message: string): AdminActionState {
  return { message, status: "error" };
}

function databaseErrorState(code?: string): AdminActionState {
  if (code === "23505") {
    return errorState("Запис із такою назвою або slug уже існує.");
  }

  if (code === "23503") {
    return errorState(
      "Запис використовується в каталозі. Спочатку перемістіть або видаліть пов'язані товари.",
    );
  }

  if (code === "42501") {
    return errorState("Недостатньо прав. Увійдіть в адмін-акаунт повторно.");
  }

  return errorState("Не вдалося зберегти дані. Спробуйте ще раз.");
}

async function verifiedAdmin() {
  const context = await getAdminContext();

  return context.userId && context.isAdmin ? context : null;
}

function validateCategory(formData: FormData): ValidatedValues<CategoryValues> {
  const name = normalizedText(formData, "name");
  const slug = stringValue(formData, "slug").toLowerCase();
  const description = stringValue(formData, "description");
  const sortOrder = numericValue(stringValue(formData, "sortOrder"));

  if (name.length < 2 || name.length > 100) {
    return {
      error: errorState("Назва категорії має містити від 2 до 100 символів."),
    };
  }

  if (!SLUG_PATTERN.test(slug) || slug.length > 120) {
    return {
      error: errorState(
        "Slug має містити лише латинські літери, цифри та дефіси.",
      ),
    };
  }

  if (description.length > 2000) {
    return { error: errorState("Опис категорії занадто довгий.") };
  }

  if (
    sortOrder === null ||
    !Number.isInteger(sortOrder) ||
    sortOrder < 0 ||
    sortOrder > 10000
  ) {
    return {
      error: errorState("Порядок має бути цілим числом від 0 до 10000."),
    };
  }

  return {
    values: {
      description,
      is_active: checkboxValue(formData, "isActive"),
      name,
      show_in_showcase: checkboxValue(formData, "showInShowcase"),
      slug,
      sort_order: sortOrder,
    },
  };
}

function validateProduct(formData: FormData): ValidatedValues<ProductValues> {
  const name = normalizedText(formData, "name");
  const slug = stringValue(formData, "slug").toLowerCase();
  const description = stringValue(formData, "description");
  const ingredients = stringValue(formData, "ingredients")
    .split(/[,;\n]/)
    .map((ingredient) => ingredient.trim().replace(/\s+/g, " "))
    .filter(Boolean);
  const categoryId = stringValue(formData, "categoryId");
  const price = numericValue(stringValue(formData, "price"));
  const originalPrice = numericValue(stringValue(formData, "originalPrice"));
  const weight = normalizedText(formData, "weight");
  const sortOrder = numericValue(stringValue(formData, "sortOrder"));
  const stockQuantity = numericValue(stringValue(formData, "stockQuantity"));

  if (name.length < 2 || name.length > 160) {
    return {
      error: errorState("Назва товару має містити від 2 до 160 символів."),
    };
  }

  if (!SLUG_PATTERN.test(slug) || slug.length > 180) {
    return {
      error: errorState(
        "Slug має містити лише латинські літери, цифри та дефіси.",
      ),
    };
  }

  if (!UUID_PATTERN.test(categoryId)) {
    return { error: errorState("Оберіть категорію товару.") };
  }

  if (price === null || price < 0 || price > 9999999999.99) {
    return { error: errorState("Вкажіть коректну ціну.") };
  }

  if (
    originalPrice !== null &&
    (originalPrice < price || originalPrice > 9999999999.99)
  ) {
    return {
      error: errorState("Стара ціна не може бути меншою за поточну."),
    };
  }

  if (
    description.length > 10000 ||
    weight.length > 100 ||
    ingredients.length > 100 ||
    ingredients.some((ingredient) => ingredient.length > 160)
  ) {
    return { error: errorState("Опис, склад або вага товару занадто довгі.") };
  }

  if (
    sortOrder === null ||
    !Number.isInteger(sortOrder) ||
    sortOrder < 0 ||
    sortOrder > 10000
  ) {
    return {
      error: errorState("Порядок має бути цілим числом від 0 до 10000."),
    };
  }

  if (
    stockQuantity !== null &&
    (!Number.isInteger(stockQuantity) ||
      stockQuantity < 0 ||
      stockQuantity > 1000000)
  ) {
    return {
      error: errorState(
        "Залишок має бути цілим числом від 0 до 1 000 000.",
      ),
    };
  }

  return {
    values: {
      category_id: categoryId,
      description,
      // Old product forms don't include this setting and must not clear an existing exclusion.
      ...(formData.get("discountExclusionPresent") === "1"
        ? { exclude_from_discounts: checkboxValue(formData, "excludeFromDiscounts") }
        : {}),
      ingredients,
      in_stock:
        stockQuantity === 0
          ? false
          : checkboxValue(formData, "inStock"),
      is_active: checkboxValue(formData, "isActive"),
      is_popular: checkboxValue(formData, "isPopular"),
      name,
      organic: checkboxValue(formData, "organic"),
      original_price: originalPrice,
      price,
      slug,
      sort_order: sortOrder,
      stock_quantity: stockQuantity,
      weight: weight || null,
    },
  };
}

function mediaUrl(key: string) {
  const encodedKey = key.split("/").map(encodeURIComponent).join("/");

  return `${getApiUrl()}/admin/media/${encodedKey}`;
}

async function deleteStoredMedia(key: string, accessToken: string) {
  const response = await fetch(mediaUrl(key), {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    method: "DELETE",
  });

  return response.ok || response.status === 404;
}

export async function createCategory(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const validation = validateCategory(formData);

  if (validation.error) {
    return validation.error;
  }

  const context = await verifiedAdmin();

  if (!context) {
    return errorState("Сесія адміністратора недійсна. Увійдіть повторно.");
  }

  const { error } = await context.supabase
    .from("categories")
    .insert(validation.values);

  if (error) {
    return databaseErrorState(error.code);
  }

  revalidatePath("/admin");
  refreshCatalogCache();

  return {
    message: "Категорію створено.",
    status: "success",
  };
}

export async function updateCategory(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const categoryId = stringValue(formData, "categoryId");
  const validation = validateCategory(formData);

  if (!UUID_PATTERN.test(categoryId)) {
    return errorState("Категорію не знайдено.");
  }

  if (validation.error) {
    return validation.error;
  }

  const context = await verifiedAdmin();

  if (!context) {
    return errorState("Сесія адміністратора недійсна. Увійдіть повторно.");
  }

  const { data, error } = await context.supabase
    .from("categories")
    .update(validation.values)
    .eq("id", categoryId)
    .select("id")
    .maybeSingle();

  if (error) {
    return databaseErrorState(error.code);
  }

  if (!data) {
    return errorState("Категорію не знайдено або вона вже змінена.");
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/categories/${categoryId}`);
  refreshCatalogCache();

  return {
    message: "Зміни категорії збережено.",
    status: "success",
  };
}

export async function deleteCategory(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const categoryId = stringValue(formData, "categoryId");

  if (!UUID_PATTERN.test(categoryId)) {
    return errorState("Категорію не знайдено.");
  }

  const context = await verifiedAdmin();

  if (!context) {
    return errorState("Сесія адміністратора недійсна. Увійдіть повторно.");
  }

  const [{ data: sessionData }, mediaResult] = await Promise.all([
    context.supabase.auth.getSession(),
    context.supabase
      .from("category_media")
      .select("object_key")
      .eq("category_id", categoryId),
  ]);
  const accessToken = sessionData.session?.access_token;

  if (!accessToken) {
    return errorState("Сесія адміністратора завершилася. Увійдіть повторно.");
  }

  if (mediaResult.error) {
    return databaseErrorState(mediaResult.error.code);
  }

  const { error } = await context.supabase
    .from("categories")
    .delete()
    .eq("id", categoryId);

  if (error) {
    return databaseErrorState(error.code);
  }

  const cleanupResults = await Promise.allSettled(
    (mediaResult.data ?? []).map(({ object_key }) =>
      deleteStoredMedia(object_key, accessToken),
    ),
  );

  if (
    cleanupResults.some(
      (result) => result.status === "rejected" || !result.value,
    )
  ) {
    console.error("Category media cleanup requires a retry.", { categoryId });
  }

  revalidatePath("/admin");
  refreshCatalogCache();
  redirect("/admin");
}

export async function createProduct(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const validation = validateProduct(formData);

  if (validation.error) {
    return validation.error;
  }

  const context = await verifiedAdmin();

  if (!context) {
    return errorState("Сесія адміністратора недійсна. Увійдіть повторно.");
  }

  const { data, error } = await context.supabase
    .from("products")
    .insert({ exclude_from_discounts: false, ...validation.values })
    .select("id")
    .single();

  if (error || !data) {
    return databaseErrorState(error?.code);
  }

  revalidatePath("/admin");
  refreshCatalogCache();
  redirect(`/admin/products/${data.id}`);
}

export async function updateProduct(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const productId = stringValue(formData, "productId");
  const validation = validateProduct(formData);

  if (!UUID_PATTERN.test(productId)) {
    return errorState("Товар не знайдено.");
  }

  if (validation.error) {
    return validation.error;
  }

  const context = await verifiedAdmin();

  if (!context) {
    return errorState("Сесія адміністратора недійсна. Увійдіть повторно.");
  }

  const { data, error } = await context.supabase
    .from("products")
    .update(validation.values)
    .eq("id", productId)
    .select("id")
    .maybeSingle();

  if (error) {
    return databaseErrorState(error.code);
  }

  if (!data) {
    return errorState("Товар не знайдено або він уже змінений.");
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/products/${productId}`);
  refreshCatalogCache();

  return {
    message: "Зміни товару збережено.",
    status: "success",
  };
}

export async function updateProductStock(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const productId = stringValue(formData, "productId");
  const expectedValue = stringValue(formData, "expectedStock");
  const stockValue = stringValue(formData, "stockQuantity");
  const expectedStock = expectedValue === "" ? null : numericValue(expectedValue);
  const stockQuantity = stockValue === "" ? null : numericValue(stockValue);

  if (!UUID_PATTERN.test(productId)) {
    return errorState("Товар не знайдено.");
  }

  if (
    (expectedValue !== "" &&
      (expectedStock === null || !Number.isInteger(expectedStock))) ||
    (stockValue !== "" &&
      (stockQuantity === null ||
        !Number.isInteger(stockQuantity) ||
        stockQuantity < 0 ||
        stockQuantity > 1000000))
  ) {
    return errorState("Вкажіть цілий залишок від 0 до 1 000 000.");
  }

  const context = await verifiedAdmin();

  if (!context) {
    return errorState("Сесія адміністратора недійсна. Увійдіть повторно.");
  }

  const { data, error } = await context.supabase.rpc("set_product_stock", {
    ...(expectedStock === null ? {} : { p_expected_stock: expectedStock }),
    ...(stockQuantity === null ? {} : { p_new_stock: stockQuantity }),
    p_product_id: productId,
  });

  if (error) {
    return databaseErrorState(error.code);
  }

  if (!data) {
    return errorState("Залишок уже змінився. Оновіть сторінку.");
  }

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/dashboard");
  revalidatePath(`/admin/products/${productId}`);
  revalidatePath("/cart");
  revalidatePath("/catalog");
  refreshCatalogCache();

  return {
    message:
      stockQuantity === null
        ? "Облік залишку вимкнено."
        : `Збережено: ${stockQuantity} шт.`,
    status: "success",
  };
}

export async function deleteProduct(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const productId = stringValue(formData, "productId");

  if (!UUID_PATTERN.test(productId)) {
    return errorState("Товар не знайдено.");
  }

  const context = await verifiedAdmin();

  if (!context) {
    return errorState("Сесія адміністратора недійсна. Увійдіть повторно.");
  }

  const [{ data: sessionData }, mediaResult] = await Promise.all([
    context.supabase.auth.getSession(),
    context.supabase
      .from("product_media")
      .select("object_key")
      .eq("product_id", productId),
  ]);
  const accessToken = sessionData.session?.access_token;

  if (!accessToken) {
    return errorState("Сесія адміністратора завершилася. Увійдіть повторно.");
  }

  if (mediaResult.error) {
    return databaseErrorState(mediaResult.error.code);
  }

  const { error } = await context.supabase
    .from("products")
    .delete()
    .eq("id", productId);

  if (error) {
    return databaseErrorState(error.code);
  }

  const cleanupResults = await Promise.allSettled(
    (mediaResult.data ?? []).map(({ object_key }) =>
      deleteStoredMedia(object_key, accessToken),
    ),
  );

  if (
    cleanupResults.some(
      (result) => result.status === "rejected" || !result.value,
    )
  ) {
    console.error("Product media cleanup requires a retry.", { productId });
  }

  revalidatePath("/admin");
  refreshCatalogCache();
  redirect("/admin");
}

export async function updateProductPrice(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const productId = stringValue(formData, "productId");
  const expectedPrice = numericValue(stringValue(formData, "expectedPrice"));
  const priceText = stringValue(formData, "price");
  const price = numericValue(priceText);

  if (
    !UUID_PATTERN.test(productId) ||
    expectedPrice === null ||
    price === null ||
    !/^\d{1,10}(?:[.,]\d{1,2})?$/.test(priceText) ||
    price < 0
  ) {
    return errorState("Вкажіть коректну ціну (до двох знаків після коми).");
  }

  const context = await verifiedAdmin();
  if (!context) return errorState("Сесія адміністратора недійсна. Увійдіть повторно.");

  const { data, error } = await context.supabase
    .from("products")
    .update({ price })
    .eq("id", productId)
    .eq("price", expectedPrice)
    .or(`original_price.is.null,original_price.gte.${price}`)
    .select("id")
    .maybeSingle();

  if (error) return databaseErrorState(error.code);
  if (!data) {
    return errorState("Ціна змінилася або перевищує стару ціну. Перевірте дані в картці товару.");
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/products/${productId}`);
  refreshCatalogCache();

  return { message: "Ціну збережено.", status: "success" };
}

export async function bulkUpdateProducts(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const ids = [...new Set(formData.getAll("selectedProduct"))];
  const operation = stringValue(formData, "operation");
  if (
    !ids.length ||
    ids.length > 20 ||
    !ids.every((id): id is string => typeof id === "string" && UUID_PATTERN.test(id)) ||
    !["hide", "popular", "not-popular"].includes(operation)
  ) {
    return errorState("Оберіть від 1 до 20 товарів і дію.");
  }

  const context = await verifiedAdmin();
  if (!context) return errorState("Сесія адміністратора недійсна. Увійдіть повторно.");

  const update = operation === "hide" ? { is_active: false } : { is_popular: operation === "popular" };
  const { data, error } = await context.supabase
    .from("products")
    .update(update)
    .in("id", ids)
    .select("id");

  if (error) return databaseErrorState(error.code);
  revalidatePath("/admin");
  for (const id of ids) revalidatePath(`/admin/products/${id}`);
  refreshCatalogCache();
  return { message: `Оновлено товарів: ${data?.length ?? 0} з ${ids.length}.`, status: "success" };
}

export async function duplicateProductDraft(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const productId = stringValue(formData, "productId");
  if (!UUID_PATTERN.test(productId)) return errorState("Товар не знайдено.");

  const context = await verifiedAdmin();
  if (!context) return errorState("Сесія адміністратора недійсна. Увійдіть повторно.");

  const { data: original, error: readError } = await context.supabase
    .from("products")
    .select("category_id,subcategory_id,name,description,ingredients,organic,original_price,price,slug,weight,exclude_from_discounts")
    .eq("id", productId)
    .maybeSingle();
  if (readError) return databaseErrorState(readError.code);
  if (!original) return errorState("Товар не знайдено.");

  const suffix = crypto.randomUUID().slice(0, 12);
  const baseSlug = original.slug.toLowerCase().normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-").slice(0, 150).replace(/^-+|-+$/g, "") || "product";
  const { data, error } = await context.supabase
    .from("products")
    .insert({
      ...original,
      name: `${original.name.slice(0, 148)} (копія)`,
      slug: `${baseSlug}-copy-${suffix}`,
      sort_order: 0,
      stock_quantity: 0,
      in_stock: false,
      is_active: false,
      is_popular: false,
    })
    .select("id")
    .single();

  if (error || !data) return databaseErrorState(error?.code);
  revalidatePath("/admin");
  redirect(`/admin/products/${data.id}`);
}
