"use client";

import { Check, Minus, Plus, ShoppingBag, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";

import {
  MAX_CART_LINES,
  MAX_CART_QUANTITY,
  type CartProduct,
} from "../../lib/cart";
import { useCart } from "./cart-provider";

type AddToCartButtonProps = {
  compact?: boolean;
  product: CartProduct;
};

type AddState = "added" | "full" | "idle" | "limit";

export function AddToCartButton({
  compact = false,
  product,
}: AddToCartButtonProps) {
  const { addItem, addItems, hydrated, items } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [state, setState] = useState<AddState>("idle");

  useEffect(() => {
    if (state === "idle") {
      return;
    }

    const timeout = window.setTimeout(() => setState("idle"), 2200);
    return () => window.clearTimeout(timeout);
  }, [state]);

  const existing = items.find((item) => item.id === product.id);
  const stockLimit = Math.min(product.stockQuantity ?? MAX_CART_QUANTITY, MAX_CART_QUANTITY);
  const canAddLine = Boolean(existing) || items.length < MAX_CART_LINES;
  const availableQuantity = product.inStock && canAddLine
    ? Math.max(0, stockLimit - (existing?.quantity ?? 0))
    : 0;
  const selectedQuantity = Math.min(quantity, availableQuantity);
  const maxMessage = canAddLine ? "Увесь доступний залишок у кошику" : "Кошик заповнений";

  const label = !product.inStock
    ? "Немає в наявності"
    : state === "added"
      ? "Додано до кошика"
      : state === "limit"
        ? "Досягнуто доступний залишок"
        : state === "full"
          ? "Кошик заповнений"
          : hydrated && availableQuantity === 0
            ? maxMessage
            : compact ? "Додати" : "Додати до кошика";
  const warning = state === "limit" || state === "full";

  const addSelectedQuantity = () => {
    if (selectedQuantity < 1) return;
    addItems([{ product, quantity: selectedQuantity }]);
    setQuantity(1);
    setState("added");
  };

  const button = (
    <button
      aria-label={compact ? `${label}: ${product.name}` : undefined}
      aria-live="polite"
      className={compact ? "product-card-cart" : "store-primary-action"}
      disabled={!hydrated || availableQuantity === 0}
      onClick={() => {
        if (compact) {
          const result = addItem(product);
          setState(result === "unavailable" ? "idle" : result);
          return;
        }

        addSelectedQuantity();
      }}
      title={compact ? `${label}: ${product.name}` : undefined}
      type="button"
    >
      {state === "added" ? (
        <Check aria-hidden size={19} strokeWidth={2} />
      ) : warning ? (
        <TriangleAlert aria-hidden size={18} strokeWidth={1.9} />
      ) : (
        <ShoppingBag aria-hidden size={19} strokeWidth={1.9} />
      )}
      {label}
    </button>
  );

  if (compact) return button;

  return (
    <div className="product-purchase-controls">
      <div
        aria-label="Кількість товару"
        className="product-quantity"
        role="group"
      >
        <button
          aria-label="Зменшити кількість"
          disabled={!hydrated || selectedQuantity <= 1}
          onClick={() => setQuantity(Math.max(1, selectedQuantity - 1))}
          type="button"
        >
          <Minus aria-hidden size={17} />
        </button>
        <output aria-live="polite" aria-label={`Кількість: ${selectedQuantity}`}>
          {selectedQuantity}
        </output>
        <button
          aria-label="Збільшити кількість"
          disabled={!hydrated || selectedQuantity >= availableQuantity}
          onClick={() => setQuantity(Math.min(availableQuantity, selectedQuantity + 1))}
          type="button"
        >
          <Plus aria-hidden size={17} />
        </button>
      </div>
      {button}
      {hydrated && (existing || (product.inStock && !canAddLine)) ? (
        <p className="product-quantity-note" role="status">
          {existing ? `У кошику: ${existing.quantity} шт. ` : ""}
          {availableQuantity ? `Можна додати ще ${availableQuantity} шт.` : maxMessage}
        </p>
      ) : null}
    </div>
  );
}
