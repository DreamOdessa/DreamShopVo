"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "../../../lib/supabase/server";
import { safeNextPath } from "../../../lib/auth/redirect";
import { getWishlistState } from "../../../lib/wishlist";

export async function readWishlistSnapshot() {
  return getWishlistState();
}

function formValue(formData: FormData, name: string) {
  const value = formData.get(name);

  return typeof value === "string" ? value.trim() : "";
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

export async function toggleWishlistItem(formData: FormData) {
  const productId = formValue(formData, "productId");
  const returnPath = safeNextPath(
    formValue(formData, "returnPath"),
    "/catalog",
  );
  const remove = formValue(formData, "wishlisted") === "true";

  if (!isUuid(productId)) {
    return { status: "invalid" as const };
  }

  const supabase = await createClient();
  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (claimsError || !userId) {
    redirect(
      `/auth?next=${encodeURIComponent(returnPath)}`,
    );
  }

  const result = remove
    ? await supabase
        .from("wishlist_items")
        .delete()
        .eq("user_id", userId)
        .eq("product_id", productId)
    : await supabase.from("wishlist_items").insert({
        product_id: productId,
        user_id: userId,
      });

  // An already-present row means a concurrent/stale add request reached the
  // desired state. `upsert` would require UPDATE permission for this table.
  if (result.error && (remove || result.error.code !== "23505")) {
    throw new Error("Unable to update the wishlist.");
  }

  revalidatePath(returnPath);
  revalidatePath("/wishlist");
  return { status: "success" as const, wishlisted: !remove };
}
