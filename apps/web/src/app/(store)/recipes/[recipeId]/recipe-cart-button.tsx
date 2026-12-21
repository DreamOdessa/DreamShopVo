"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useState } from "react";

import { useCart } from "../../../../components/storefront/cart-provider";
import { mergeCartItems, type CartAddition } from "../../../../lib/cart";
import styles from "../recipe-menu.module.css";

export function RecipeCartButton({ additions }: { additions: CartAddition[] }) {
  const { addItems, hydrated, items } = useCart();
  const [message, setMessage] = useState("");
  const available = additions.filter(({ product }) => product.inStock && (product.stockQuantity ?? 1) > 0);

  function addIngredients() {
    const next = mergeCartItems(items, available);
    const previousCount = items.reduce((total, item) => total + item.quantity, 0);
    const added = next.reduce((total, item) => total + item.quantity, 0) - previousCount;
    if (!added) {
      setMessage("Не вдалося додати товари. Перевірте залишки або кількість у кошику.");
      return;
    }
    addItems(available);
    const expected = additions.reduce((total, item) => total + item.quantity, 0);
    setMessage(added < expected
      ? "Додано одиниць товару: " + added + ". Решта недоступна або досягнуто ліміту кошика."
      : "Усі товари з рецепта додано до кошика.");
  }

  return (
    <div className={styles.cartPanel}>
      <p>До кошика потраплять лише товари DreamShop у зазначеній кількості.</p>
      {!available.length ? <p>Зараз цих товарів немає в наявності.</p> : (
        <div className={styles.utilityLinks}>
          <button className="store-primary-action" disabled={!hydrated} onClick={addIngredients} type="button">
            <ShoppingBag aria-hidden="true" size={18} /> Додати всі доступні інгредієнти
          </button>
          <Link href="/cart">Перейти до кошика</Link>
        </div>
      )}
      <p aria-live="polite" className={styles.cartFeedback} role="status">{message}</p>
    </div>
  );
}
