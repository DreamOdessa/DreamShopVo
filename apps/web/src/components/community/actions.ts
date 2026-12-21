"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { communityId, deliveredPurchase, getCommunityAccount, getCommunityFlags, reviewPhotoBucket, reviewPhotoPath } from "../../lib/community/data";
import { communityPhotoInputLimit, communityPhotoMime, normalizeReviewPhoto } from "../../lib/community/photo";

export type CommunityResult = { status: "idle" | "success" | "error"; message: string };
const fail = (message: string): CommunityResult => ({ status: "error", message });
const ok = (message: string): CommunityResult => ({ status: "success", message });

function readProduct(d: FormData) {
  const productId = d.get("productId"), slug = d.get("productSlug");
  if (typeof productId !== "string" || !communityId.test(productId)
      || typeof slug !== "string" || slug.length > 180 || !/^[\p{L}\p{N}_.-]+$/u.test(slug)
      || slug === "." || slug === "..") return null;
  return { productId, path: `/product/${encodeURIComponent(slug)}` };
}

export async function submitReview(_state: CommunityResult, formData: FormData): Promise<CommunityResult> {
  const product = readProduct(formData);
  const flags = await getCommunityFlags();
  if (!product || !flags.reviews) return fail("Відгуки зараз недоступні.");
  const { client, userId } = await getCommunityAccount();
  if (!userId) return fail("Увійдіть, щоб залишити відгук.");
  const rating = Number(formData.get("rating")), body = formData.get("body");
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 ||
      typeof body !== "string" || body.trim().length < 10 || body.trim().length > 1200
      || formData.get("consent") !== "on") {
    return fail("Потрібна оцінка, відгук від 10 до 1200 символів і згода на публікацію.");
  }
  const purchase = await deliveredPurchase(client, userId, product.productId);
  if (purchase.error) return fail("Не вдалося перевірити замовлення. Спробуйте ще раз.");
  if (!purchase.data?.length) return fail("Відгук можна залишити після доставки цього товару.");

  const photo = formData.get("photo");
  let photoBuffer: Uint8Array<ArrayBuffer> | undefined;
  if (photo instanceof File && photo.size > 0) {
    if (!flags.photos || photo.size > communityPhotoInputLimit || !communityPhotoMime.includes(photo.type)
      || formData.get("photoConsent") !== "on") {
      return fail("Фото потребує окремої згоди. Підтримуються JPEG, PNG і WebP до 3 МБ.");
    }
    try { photoBuffer = await normalizeReviewPhoto(await photo.arrayBuffer()); }
    catch { return fail("Не вдалося підготувати фото. Завантажте нерухоме зображення меншого розміру."); }
  }

  const id = randomUUID();
  const review = await client.from("product_reviews").insert({
    id, product_id: product.productId, rating, body: body.trim(), has_photo: Boolean(photoBuffer),
  });
  if (review.error?.code === "23505") return fail("У вас уже є відгук на цей товар.");
  if (review.error) return fail("Відгук не збережено. Спробуйте ще раз.");
  if (photoBuffer) {
    const uploaded = await client.storage.from(reviewPhotoBucket)
      .upload(reviewPhotoPath(id), photoBuffer, { contentType: "image/webp", upsert: false });
    if (uploaded.error) {
      const removed = await client.from("product_reviews").delete().eq("id", id).select("id").maybeSingle();
      revalidatePath(product.path);
      return fail(removed.data
        ? "Фото не вдалося зберегти. Відгук не подано, спробуйте ще раз."
        : "Фото не вдалося зберегти. Перевірте чернетку відгуку перед новою спробою.");
    }
  }
  revalidatePath(product.path);
  revalidatePath("/admin/reviews");
  return ok("Відгук надіслано на модерацію.");
}

export async function removeOwnReview(_state: CommunityResult, formData: FormData): Promise<CommunityResult> {
  const product = readProduct(formData);
  if (!product) return fail("Не вдалося визначити товар.");
  const { client, userId } = await getCommunityAccount();
  if (!userId) return fail("Увійдіть, щоб видалити відгук.");
  const result = await client.rpc("my_product_review", { p_product_id: product.productId });
  if (result.error) return fail("Не вдалося завантажити відгук. Спробуйте ще раз.");
  const review = result.data?.[0];
  if (!review) return fail("Відгук не знайдено.");
  if (formData.get("confirm") !== "on") return fail("Підтвердьте видалення відгуку.");
  if (review.has_photo) {
    const removed = await client.storage.from(reviewPhotoBucket).remove([reviewPhotoPath(review.id)]);
    if (removed.error) return fail("Не вдалося видалити фото. Спробуйте ще раз.");
  }
  const { data, error } = await client.from("product_reviews").delete().eq("id", review.id).select("id").maybeSingle();
  if (error || !data) return fail("Не вдалося видалити відгук.");
  revalidatePath(product.path);
  revalidatePath("/admin/reviews");
  return ok("Відгук видалено.");
}

export async function changeRestockSubscription(_state: CommunityResult, formData: FormData): Promise<CommunityResult> {
  const product = readProduct(formData);
  if (!product) return fail("Не вдалося визначити товар.");
  const { client, userId } = await getCommunityAccount();
  if (!userId) return fail("Увійдіть, щоб отримати сповіщення.");
  const change = formData.get("change");
  if (change === "unsubscribe") {
    const { error } = await client.from("product_restock_subscriptions").delete().eq("product_id", product.productId);
    if (error) return fail("Не вдалося скасувати нагадування.");
  } else if (change === "subscribe" && (await getCommunityFlags()).restock) {
    const { error } = await client.from("product_restock_subscriptions").insert({ product_id: product.productId });
    if (error && error.code !== "23505") return fail("Не вдалося зберегти нагадування. Можливо, товар уже доступний.");
  } else return fail("Нагадування зараз недоступні.");
  revalidatePath(product.path);
  return ok(change === "subscribe" ? "Сповістимо в особистому кабінеті." : "Нагадування скасовано.");
}
