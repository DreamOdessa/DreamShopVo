"use client";

import { Check, Minus, Plus, ShoppingBag, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  MAX_CART_LINES,
  MAX_CART_QUANTITY,
  type CartProduct,
} from "../../lib/cart";
import { useCart } from "./cart-provider";
import styles from "./shopping-extras.module.css";

type AddToCartButtonProps = {
  compact?: boolean;
  displayPrice?: number;
  mobileDock?: boolean;
  product: CartProduct;
};

type AddState = "added" | "full" | "idle" | "limit";

export function AddToCartButton({
  compact = false,
  displayPrice,
  mobileDock = false,
  product,
}: AddToCartButtonProps) {
  const { addItem, addItems, hydrated, items } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [state, setState] = useState<AddState>("idle");
  const inline = useRef<HTMLDivElement>(null);
  const [inlineAbove, setInlineAbove] = useState(false);
  useEffect(() => {
    if (!mobileDock || !inline.current) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setInlineAbove(Boolean(inline.current && inline.current.getBoundingClientRect().bottom < 68));
      });
    };
    measure();
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [mobileDock]);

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
  const maxMessage = !canAddLine ? "Кошик заповнений" : product.stockQuantity == null || product.stockQuantity > MAX_CART_QUANTITY
    ? "Досягнуто обмеження кількості в кошику" : "Увесь доступний залишок у кошику";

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
        if (compact && selectedQuantity === 1) {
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

  if (compact) return (
    <div className={styles.compactPurchase}>
      <div className={styles.compactQuantity} role="group" aria-label={`Кількість: ${product.name}`}
        style={!product.inStock ? { visibility: "hidden" } : undefined}>
        <button type="button" aria-label={`Зменшити кількість: ${product.name}`}
          disabled={!hydrated || selectedQuantity <= 1}
          onClick={() => setQuantity(Math.max(1, selectedQuantity - 1))}>
          <Minus aria-hidden size={14} />
        </button>
        <output aria-live="polite">{selectedQuantity}</output>
        <button type="button" aria-label={`Збільшити кількість: ${product.name}`}
          disabled={!hydrated || selectedQuantity >= availableQuantity}
          onClick={() => setQuantity(Math.min(availableQuantity, selectedQuantity + 1))}>
          <Plus aria-hidden size={14} />
        </button>
      </div>
      {button}
    </div>
  );

  return (
    <div className="product-purchase-controls" ref={inline}>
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
      {inlineAbove && hydrated && product.inStock ? (
        <section className={styles.mobileBuy} aria-label="Швидка покупка">
          <span>{new Intl.NumberFormat("uk-UA", { style: "currency", currency: "UAH" }).format(displayPrice ?? product.price)}</span>
          <button
            className="store-primary-action"
            disabled={availableQuantity === 0}
            onClick={addSelectedQuantity}
            type="button"
          >{label}</button>
        </section>
      ) : null}
      {hydrated && product.inStock ? (
        <p className="product-quantity-note" role="status">
          {existing ? `У кошику: ${existing.quantity} шт. ` : ""}
          {availableQuantity ? `Можна додати ${existing ? "ще " : "до "}${availableQuantity} шт.` : maxMessage}
        </p>
      ) : null}
    </div>
  );
}
