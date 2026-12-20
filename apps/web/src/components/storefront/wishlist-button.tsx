"use client";

import { Heart } from "lucide-react";
import { useFormStatus } from "react-dom";
import { useState } from "react";

import { toggleWishlistItem } from "../../app/(store)/wishlist/actions";
import { useWishlist } from "./wishlist-provider";

type WishlistButtonProps = {
  compact?: boolean;
  productId: string;
  productName: string;
  returnPath: string;
  wishlisted: boolean;
};

function WishlistSubmitButton({
  actionLabel,
  loading,
  compact,
  wishlisted,
}: Pick<WishlistButtonProps, "compact" | "wishlisted"> & {
  actionLabel: string;
  loading: boolean;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      aria-label={actionLabel}
      aria-pressed={wishlisted}
      className={`wishlist-button${wishlisted ? " is-active" : ""}`}
      disabled={pending || loading}
      title={actionLabel}
      type="submit"
    >
      <Heart
        aria-hidden
        fill={wishlisted ? "currentColor" : "none"}
        size={compact ? 18 : 19}
        strokeWidth={1.8}
      />
      {compact ? null : (
        <span>{pending ? "Збереження…" : wishlisted ? "В обраному" : "До обраного"}</span>
      )}
    </button>
  );
}

export function WishlistButton({
  compact = false,
  productId,
  productName,
  returnPath,
  wishlisted,
}: WishlistButtonProps) {
  const { ids, pending, update } = useWishlist();
  const [localWishlisted, setLocalWishlisted] = useState<boolean>();
  const [failed, setFailed] = useState(false);
  const currentWishlisted = ids ? ids.has(productId) : localWishlisted ?? wishlisted;

  const actionLabel = currentWishlisted
    ? `Видалити ${productName} з обраного`
    : `Додати ${productName} до обраного`;

  const updateWishlist = async (formData: FormData) => {
    setFailed(false);
    try {
      const result = await toggleWishlistItem(formData);
      if (result?.status === "success") {
        update(productId, result.wishlisted);
        setLocalWishlisted(result.wishlisted);
      }
    } catch (error) {
      if (error && typeof error === "object" && "digest" in error &&
          String(error.digest).startsWith("NEXT_REDIRECT")) {
        throw error;
      }
      setFailed(true);
    }
  };

  return (
    <form
      action={updateWishlist}
      className={compact ? "wishlist-form wishlist-form-compact" : "wishlist-form"}
    >
      <input name="productId" type="hidden" value={productId} />
      <input name="returnPath" type="hidden" value={returnPath} />
      <input
        name="wishlisted"
        type="hidden"
        value={currentWishlisted ? "true" : "false"}
      />
      <WishlistSubmitButton
        actionLabel={actionLabel}
        compact={compact}
        loading={pending}
        wishlisted={currentWishlisted}
      />
      <span className="sr-only" role="status">
        {failed ? "Не вдалося оновити обране. Спробуйте ще раз." : ""}
      </span>
    </form>
  );
}
