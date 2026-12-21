import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../supabase/database.types";
import { createPublicClient } from "../supabase/public";
import { createClient } from "../supabase/server";

export type ReviewStatus = "pending" | "published" | "rejected";
type ReviewRow = {
  id: string;
  product_id: string;
  rating: number;
  body: string;
  has_photo: boolean;
  moderation_status: ReviewStatus;
  created_at: string;
};
export type OwnReview = Pick<ReviewRow, "id" | "moderation_status" | "has_photo">;
type Schema = Database["public"];
type CommunityDatabase = { public: Schema & {
  Tables: Schema["Tables"] & {
    product_reviews: {
      Row: ReviewRow;
      Insert: Pick<ReviewRow, "id" | "product_id" | "rating" | "body" | "has_photo">;
      Update: Pick<ReviewRow, "moderation_status">;
      Relationships: [];
    };
    product_restock_subscriptions: {
      Row: { product_id: string };
      Insert: { product_id: string };
      Update: never;
      Relationships: [];
    };
  };
  Functions: Schema["Functions"] & {
    my_product_review: { Args: { p_product_id: string }; Returns: OwnReview[] };
  };
} };

export const reviewPhotoBucket = "product-review-photos";
export const communityId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const reviewPhotoPath = (id: string) => `${id.toLowerCase()}.webp`;

// Augment generated types locally until the repository refreshes them from Supabase.
export function communityClient(client: SupabaseClient<Database>) {
  return client as unknown as SupabaseClient<CommunityDatabase>;
}

export const getCommunityFlags = cache(async () => {
  const off = { reviews: false, photos: false, restock: false };
  if (process.env.DREAMSHOP_COMMUNITY_ENABLED !== "1") return off;
  const { data, error } = await createPublicClient().from("site_settings").select("key,value")
    .in("key", ["community.reviews", "community.review_photos", "community.restock"]);
  if (error) return off;
  const active = new Set((data ?? []).filter((row) => row.value === true).map((row) => row.key));
  return {
    reviews: active.has("community.reviews"),
    photos: active.has("community.reviews") && active.has("community.review_photos"),
    restock: active.has("community.restock"),
  };
});

export async function getCommunityAccount() {
  const client = communityClient(await createClient());
  const { data, error } = await client.auth.getClaims();
  return { client, userId: error ? undefined : data?.claims?.sub };
}

export function publicReviews(productId: string) {
  return communityClient(createPublicClient()).from("product_reviews").select("id,rating,body,has_photo,created_at")
    .eq("product_id", productId).eq("moderation_status", "published").order("created_at", { ascending: false }).limit(20);
}

export function deliveredPurchase(client: SupabaseClient<CommunityDatabase>, userId: string, productId: string) {
  return client.from("order_items").select("id,order:orders!inner(id)").eq("product_id", productId)
    .eq("order.user_id", userId).eq("order.status", "delivered").limit(1);
}
