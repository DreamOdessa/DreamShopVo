"use client";

import { RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";

import { mergeCartItems, type CartItem } from "../../lib/cart";
import { useCart } from "./cart-provider";

type RepeatOrderButtonProps = {
  items: CartItem[];
  unavailableItemCount: number;
};

export function RepeatOrderButton({
  items,
  unavailableItemCount,
}: RepeatOrderButtonProps) {
  const { addItems, hydrated, items: current } = useCart();
  const additions = items.map((product) => ({ product, quantity: product.quantity }));
  const preview = mergeCartItems(current, additions);
  const requested = items.reduce((sum, item) => sum + item.quantity, 0);
  const added = preview.reduce((sum, item) => {
    const previous = current.find(({ id }) => item.id === id);
    return sum + Math.max(0, item.quantity - (previous?.quantity ?? 0));
  }, 0);
  const router = useRouter();
  const hasAvailableItems = items.length > 0;

  return (
    <div className="order-repeat">
      <button
        className="store-primary-action order-repeat-button"
        disabled={!hydrated || !added}
        onClick={() => {
          addItems(additions);
          router.push("/cart");
        }}
        type="button"
      >
        <RotateCcw aria-hidden size={18} strokeWidth={1.8} />
        {hasAvailableItems
          ? "Повторити замовлення"
          : "Товари більше недоступні"}
      </button>
      {hydrated && added < requested && (
        <p>Можна додати {added} з {requested} шт. з урахуванням залишків і вмісту кошика.</p>
      )}
      {unavailableItemCount > 0 ? (
        <p>
          Недоступні позиції не потраплять до кошика: {unavailableItemCount}.
        </p>
      ) : null}
    </div>
  );
}
