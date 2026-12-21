"use client";

import {
  Minus,
  PackageOpen,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { cartTotals, type CartItem } from "../../lib/cart";
import { publicMediaUrl } from "../../lib/media-url";
import { CheckoutProgress } from "./checkout-progress";
import { useCart } from "./cart-provider";
import { useCartInventorySync } from "./use-cart-inventory-sync";
import styles from "./shop-journey.module.css";

const priceFormatter = new Intl.NumberFormat("uk-UA", {
  currency: "UAH",
  maximumFractionDigits: 2,
  style: "currency",
});

export function CartPageContent({ discountPercent, discountLabel = "Персональна знижка" }: { discountPercent: number; discountLabel?: string }) {
  const {
    hydrated,
    clear,
    items,
    removeItem,
    restoreItems,
    updateQuantity,
  } = useCart();
  const inventory = useCartInventorySync();
  const [removed, setRemoved] = useState<CartItem[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);
  const undoNotice = removed.length ? (
    <div className={styles.cartUndo}>
      <span role="status">{removed.length === 1 ? "Товар видалено." : "Товари видалено."}</span>
      <button type="button" onClick={() => {
        restoreItems(removed);
        setRemoved([]);
      }}>Повернути до кошика</button>
    </div>
  ) : null;

  if (
    !hydrated ||
    inventory.status === "idle" ||
    inventory.status === "loading"
  ) {
    return <div className="cart-loading" role="status">Завантажуємо кошик…</div>;
  }

  if (inventory.status === "error") {
    return (
      <section className="cart-empty" aria-labelledby="cart-sync-title">
        <RefreshCw aria-hidden size={38} strokeWidth={1.4} />
        <h1 id="cart-sync-title">Не вдалося оновити кошик</h1>
        <p>Перевірте з’єднання та спробуйте ще раз.</p>
        <button
          className="store-primary-action"
          onClick={inventory.retry}
          type="button"
        >
          <RefreshCw aria-hidden size={18} strokeWidth={1.8} />
          Спробувати ще раз
        </button>
      </section>
    );
  }

  if (!items.length) {
    return (
      <section className="cart-empty" aria-labelledby="cart-title">
        <PackageOpen aria-hidden size={38} strokeWidth={1.4} />
        <h1 id="cart-title">Кошик порожній</h1>
        <p>Оберіть товари в каталозі, і вони з’являться тут.</p>
        {undoNotice}
        <Link className="store-primary-action" href="/catalog">
          Перейти до каталогу
        </Link>
      </section>
    );
  }

  const { subtotal, percent, discount, total } = cartTotals(items, discountPercent);
  const hasUnavailableItems = items.some((item) => !item.inStock);
  const removeUnavailableItems = () => {
    const unavailable = items.filter((item) => !item.inStock);
    setRemoved(unavailable);
    unavailable.forEach((item) => removeItem(item.id));
  };

  return (
    <>
      <CheckoutProgress current="cart" />
      <div className="catalog-heading">
        <p>Ваше замовлення</p>
        <h1>Кошик</h1>
        <span>{items.length} товарних позицій</span>
      </div>

      {inventory.changed ? (
        <p className="cart-sync-notice" role="status">
          Ціни або наявність товарів у кошику оновлено.
        </p>
      ) : null}

      {undoNotice}
      <div className="cart-layout">
        <section aria-label="Товари у кошику">
          <div className="cart-list-toolbar">
            <span aria-hidden="true">{items.length} товарних позицій</span>
            <button onClick={() => setConfirmClear(!confirmClear)} aria-expanded={confirmClear} aria-controls="cart-confirm-clear" type="button">
              <Trash2 aria-hidden size={16} />
              Очистити кошик
            </button>
          </div>
          <div className={styles.cartUndo} id="cart-confirm-clear" hidden={!confirmClear}>
            <span>Видалити всі товари з кошика?</span>
            <button type="button" onClick={() => {
              setRemoved(items);
              setConfirmClear(false);
              clear();
            }}>Так, очистити</button>
            <button type="button" onClick={() => setConfirmClear(false)}>Скасувати</button>
          </div>
          <div className="cart-items">
            {items.map((item) => (
              <article
                className={`cart-item${item.inStock ? "" : " is-unavailable"}`}
                key={item.id}
              >
              <Link
                className="cart-item-media"
                href={`/product/${item.slug}`}
                tabIndex={-1}
              >
                {item.imageObjectKey ? (
                  <Image
                    alt=""
                    fill
                    sizes="92px"
                    src={publicMediaUrl(item.imageObjectKey)}
                  />
                ) : (
                  <PackageOpen aria-hidden size={26} strokeWidth={1.4} />
                )}
              </Link>

              <div className="cart-item-copy">
                <Link href={`/product/${item.slug}`}>{item.name}</Link>
                <span>
                  {item.inStock
                    ? `${priceFormatter.format(item.price)} за одиницю`
                    : "Товар більше недоступний"}
                </span>
              </div>

              <div
                className="cart-quantity"
                aria-label={`Кількість товару ${item.name}`}
              >
                <button
                  aria-label="Зменшити кількість"
                  disabled={!item.inStock || item.quantity <= 1}
                  onClick={() => updateQuantity(item.id, item.quantity - 1)}
                  type="button"
                >
                  <Minus aria-hidden size={16} />
                </button>
                <input
                  aria-label="Кількість"
                  inputMode="numeric"
                  max={item.stockQuantity ?? 99}
                  min={1}
                  disabled={!item.inStock}
                  onChange={(event) =>
                    updateQuantity(item.id, Number(event.target.value))
                  }
                  type="number"
                  value={item.quantity}
                />
                <button
                  aria-label="Збільшити кількість"
                  disabled={
                    !item.inStock ||
                    item.quantity >= (item.stockQuantity ?? 99)
                  }
                  onClick={() => updateQuantity(item.id, item.quantity + 1)}
                  type="button"
                >
                  <Plus aria-hidden size={16} />
                </button>
              </div>

              <strong className="cart-item-total">
                {item.inStock
                  ? priceFormatter.format(item.price * item.quantity)
                  : "Недоступний"}
              </strong>

              <button
                className="cart-remove"
                onClick={() => {
                  setRemoved([item]);
                  setConfirmClear(false);
                  removeItem(item.id);
                }}
                title={`Видалити ${item.name}`}
                type="button"
              >
                <Trash2 aria-hidden size={18} strokeWidth={1.8} />
                <span className="sr-only">Видалити {item.name}</span>
              </button>
              </article>
            ))}
          </div>
        </section>

        <aside className="cart-summary" aria-label="Підсумок">
          <h2>Разом</h2>
          <dl>
            <div>
              <dt>Товари</dt>
              <dd>{priceFormatter.format(subtotal)}</dd>
            </div>
            {discount > 0 ? (
              <div className="checkout-discount">
                <dt>{discountLabel} ({percent}%)</dt>
                <dd>−{priceFormatter.format(discount)}</dd>
              </div>
            ) : null}
            <div>
              <dt>Доставка</dt>
              <dd>Оплачується окремо перевізнику</dd>
            </div>
          </dl>
          <div className="cart-summary-total">
            <span>Разом за товари</span>
            <strong>{priceFormatter.format(total)}</strong>
          </div>
          {hasUnavailableItems ? (
            <button
              className="store-primary-action"
              onClick={removeUnavailableItems}
              type="button"
            >
              <Trash2 aria-hidden size={17} />
              Приберіть недоступні товари
            </button>
          ) : (
            <Link className="store-primary-action" href="/checkout">
              Оформити замовлення
            </Link>
          )}
          <Link className="cart-continue" href="/catalog">
            Продовжити покупки
          </Link>
        </aside>
      </div>
    </>
  );
}
