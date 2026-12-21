"use client";

import { RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef } from "react";

import type { CartItem } from "../../lib/cart";
import { useCart } from "./cart-provider";
import styles from "./shopping-extras.module.css";

type RepeatOrderButtonProps = {
  items: CartItem[];
  unavailableItemCount: number;
};

const formatPrice = new Intl.NumberFormat("uk-UA", { style: "currency", currency: "UAH" });

export function RepeatOrderButton({ items, unavailableItemCount }: RepeatOrderButtonProps) {
  const { addItems, hydrated } = useCart();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const hasAvailableItems = items.length > 0;
  const subtotal = items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0) / 100;

  return (
    <div className="order-repeat">
      <button
        className="store-primary-action order-repeat-button"
        disabled={!hydrated || !hasAvailableItems}
        onClick={() => dialog.current?.showModal()}
        ref={trigger}
        type="button"
      >
        <RotateCcw aria-hidden size={18} strokeWidth={1.8} />
        {hasAvailableItems ? "Повторити замовлення" : "Товари більше недоступні"}
      </button>
      {unavailableItemCount > 0 ? (
        <p>Недоступні позиції не потраплять до кошика: {unavailableItemCount}.</p>
      ) : null}
      <dialog aria-labelledby={titleId} className={styles.orderDialog} ref={dialog} onClose={() => trigger.current?.focus()}>
        <h2 id={titleId}>Переглянути повторне замовлення</h2>
        <p>Ціни й доступні залишки актуальні на момент перегляду. Це ще не замовлення.</p>
        <ul>
          {items.map((item) => <li key={item.id}>{item.name} × {item.quantity} · {formatPrice.format(item.price)}</li>)}
        </ul>
        <p>Орієнтовна сума за товари: <strong>{formatPrice.format(subtotal)}</strong>.</p>
        <div className={styles.dialogActions}>
          <button className="store-primary-action" type="button" onClick={() => {
            addItems(items.map((item) => ({ product: item, quantity: item.quantity })));
            dialog.current?.close();
            router.push("/cart");
          }}>Додати доступні товари до кошика</button>
          <button autoFocus className={styles.quietButton} type="button" onClick={() => dialog.current?.close()}>Скасувати</button>
        </div>
      </dialog>
    </div>
  );
}
