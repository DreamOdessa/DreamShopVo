"use server";

import { revalidatePath } from "next/cache";
import { getAdminContext } from "../../../lib/auth/admin";
import { communityClient, communityId, getCommunityFlags, reviewPhotoBucket, reviewPhotoPath } from "../../../lib/community/data";
import { communityPhotoOutputLimit, normalizeReviewPhoto } from "../../../lib/community/photo";
import type { CommunityResult } from "../../../components/community/actions";

const fail = (message: string): CommunityResult => ({ status: "error", message });

export async function moderateReview(_state: CommunityResult, formData: FormData): Promise<CommunityResult> {
  const { isAdmin, supabase } = await getAdminContext();
  if (!isAdmin) return fail("Для модерації потрібен доступ адміністратора.");
  const flags = await getCommunityFlags();
  if (!flags.reviews) return fail("Відгуки вимкнено.");
  const id = formData.get("id"), decision = formData.get("decision"), previous = formData.get("previous");
  if (typeof id !== "string" || !communityId.test(id) ||
      (decision !== "published" && decision !== "rejected") ||
      (previous !== "pending" && previous !== "published" && previous !== "rejected") ||
      decision === previous) return fail("Некоректна дія.");

  const client = communityClient(supabase);
  const { data: review, error } = await client.from("product_reviews")
    .select("product_id,has_photo,moderation_status").eq("id", id).maybeSingle();
  if (error || !review || review.moderation_status !== previous) return fail("Відгук змінився. Оновіть сторінку.");

  if (decision === "published" && review.has_photo) {
    if (!flags.photos) return fail("Публікацію фото вимкнено.");
    if (formData.get("photoChecked") !== "on") return fail("Спочатку перевірте фото й підтвердьте модерацію.");
    const photo = await client.storage.from(reviewPhotoBucket).download(reviewPhotoPath(id));
    if (photo.error || !photo.data || photo.data.size > communityPhotoOutputLimit) {
      return fail("Фото ще недоступне; відгук не опубліковано.");
    }
    try { await normalizeReviewPhoto(await photo.data.arrayBuffer()); }
    catch { return fail("Фото не вдалося перевірити; відгук не опубліковано."); }
  }

  const { data, error: updateError } = await client.from("product_reviews")
    .update({ moderation_status: decision }).eq("id", id).eq("moderation_status", previous).select("id").maybeSingle();
  if (updateError || !data) return fail("Статус не збережено. Оновіть сторінку.");
  const { data: product } = await supabase.from("products").select("slug").eq("id", review.product_id).maybeSingle();
  if (product) revalidatePath(`/product/${encodeURIComponent(product.slug)}`);
  revalidatePath("/admin/reviews");
  return { status: "success", message: decision === "published" ? "Відгук опубліковано." : "Відгук приховано." };
}
