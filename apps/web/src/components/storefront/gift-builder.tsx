"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { MAX_CART_LINES, MAX_CART_QUANTITY, type CartProduct } from "../../lib/cart";
import { useCart } from "./cart-provider";
import styles from "./shopping-extras.module.css";

type Entry = { category: string; product: CartProduct };
const format = new Intl.NumberFormat("uk-UA", { style: "currency", currency: "UAH" });

export function GiftBuilder({ entries }: { entries: Entry[] }) {
  const [selection, setSelection] = useState<string[]>([]);
  const [category, setCategory] = useState("");
  const router = useRouter();
  const { items, addItems, hydrated } = useCart();
  const chosen = entries.filter(({ product }) => selection.includes(product.id));
  const categories = [...new Set(entries.map((entry) => entry.category))];
  const available = chosen.filter(({ product }) => {
    const inCart = items.find((item) => item.id === product.id)?.quantity ?? 0;
    return inCart < Math.min(product.stockQuantity ?? MAX_CART_QUANTITY, MAX_CART_QUANTITY);
  });
  const current = new Set(items.map((item) => item.id));
  const fits = items.length + available.filter(({ product }) => !current.has(product.id)).length <= MAX_CART_LINES;
  const total = chosen.reduce((sum, { product }) => sum + Math.round(product.price * 100), 0) / 100;

  return (
    <div className={styles.giftBuilder}>
      <label>Категорія <select value={category} onChange={(event) => setCategory(event.target.value)}>
        <option value="">Усі категорії</option>
        {categories.map((label) => <option key={label}>{label}</option>)}
      </select></label>
      <fieldset>
        <legend>Товари для добірки</legend>
        <div className={styles.giftOptions}>
          {entries.filter((entry) => !category || entry.category === category).map(({ product }) => (
            <label key={product.id}>
              <input type="checkbox" checked={selection.includes(product.id)}
                disabled={!hydrated || (selection.length >= 6 && !selection.includes(product.id))}
                onChange={(event) => setSelection((ids) => event.target.checked
                  ? ids.includes(product.id) || ids.length >= 6 ? ids : [...ids, product.id]
                  : ids.filter((id) => id !== product.id))} />
              <span>{product.name}<small>{format.format(product.price)}</small></span>
            </label>
          ))}
        </div>
      </fieldset>
      <p role="status">{hydrated ? `Вибрано ${chosen.length} з 6 · ${format.format(total)}.` : "Підʼєднуємо кошик…"}{hydrated && (available.length < chosen.length || !fits) ? " Деякі товари не поміщаються в кошику або досягнуто доступну кількість." : ""}</p>
      <button className="store-primary-action" type="button" disabled={!hydrated || chosen.length < 2 || available.length !== chosen.length || !fits}
        onClick={() => {
          addItems(available.map(({ product }) => ({ product, quantity: 1 })));
          router.push("/cart");
        }}>Додати добірку до кошика</button>
    </div>
  );
}
