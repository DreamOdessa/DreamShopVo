"use client";

import { ArrowRight, Minus, PackageOpen, Plus, Trash2, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { readCartAccountPricing } from "../../app/(store)/cart/actions";
import { noAccountPricing } from "../../lib/account-pricing";
import { cartTotals, MAX_CART_QUANTITY, type CartItem } from "../../lib/cart";
import { publicMediaUrl } from "../../lib/media-url";
import { useCart } from "./cart-provider";
import { useCartInventorySync } from "./use-cart-inventory-sync";
import styles from "./cart-drawer.module.css";

const price = new Intl.NumberFormat("uk-UA", {
  currency: "UAH",
  maximumFractionDigits: 2,
  style: "currency",
});

export function CartDrawer({ id, close }: { id: string; close: (restoreFocus: boolean) => void }) {
  const { hydrated, items, updateQuantity, removeItem, restoreItems } = useCart();
  const inventory = useCartInventorySync();
  const [pricing, setPricing] = useState(noAccountPricing);
  const [removed, setRemoved] = useState<CartItem | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  const pressedBackdrop = useRef(false);
  const phase = useRef<"entering" | "open" | "closing">("entering");
  const closeTimer = useRef<number | undefined>(undefined);
  const closeComplete = useRef(false);
  const hasUnavailable = items.some((item) => !item.inStock);
  const loadingInventory = inventory.status === "idle" || inventory.status === "loading";
  const canCheckout = hydrated && items.length > 0 && !hasUnavailable && inventory.status === "ready";

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;

    // Browser modality makes the page outside the cart inert, including sticky controls.
    el.showModal();
    phase.current = "entering";
    el.dataset.phase = phase.current;
    // Commit the off-screen pose before starting the first transition.
    el.getBoundingClientRect();
    const entrance = requestAnimationFrame(() => {
      if (phase.current !== "entering") return;
      phase.current = "open";
      el.dataset.phase = phase.current;
    });
    closeButton.current?.focus({ preventScroll: true });
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(entrance);
      window.clearTimeout(closeTimer.current);
      if (el.open) el.close();
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    let active = true;
    void readCartAccountPricing().then((value) => {
      if (active) setPricing(value);
    }).catch(() => { /* Full cart can retry pricing. */ });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (removed) undoButton.current?.focus({ preventScroll: true });
  }, [removed]);

  function finishClose() {
    if (closeComplete.current) return;
    closeComplete.current = true;
    window.clearTimeout(closeTimer.current);
    // Release browser modality before the trigger asks to regain focus.
    dialog.current?.close();
    close(true);
  }

  function requestClose() {
    const el = dialog.current;
    if (!el || phase.current === "closing") return;
    if (phase.current === "entering" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finishClose();
      return;
    }
    phase.current = "closing";
    el.dataset.phase = "closing";
    // Fallback if the browser cancels the transition or the document is backgrounded.
    closeTimer.current = window.setTimeout(finishClose, 410);
  }

  const totals = cartTotals(items, inventory.status === "ready" ? pricing.percent : 0);

  return (
    <dialog ref={dialog} id={id} className={styles.drawer} data-phase="entering" aria-labelledby={`${id}-title`}
      onCancel={(event) => { event.preventDefault(); requestClose(); }}
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget && event.propertyName === "transform" &&
          !event.nativeEvent.pseudoElement && phase.current === "closing") finishClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = [...event.currentTarget.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]")];
        const first = controls[0];
        const last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault(); last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault(); first?.focus();
        }
      }}
      onClickCapture={(event) => {
        if (phase.current === "closing") {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
      onPointerDown={(event) => { pressedBackdrop.current = event.target === event.currentTarget; }}
      onClick={(event) => {
        if (pressedBackdrop.current && event.target === event.currentTarget) requestClose();
        pressedBackdrop.current = false;
      }}>
      <div className={styles.inner}>
        <header className={styles.header}>
          <div><p>DreamShop</p><h2 id={`${id}-title`}>Кошик</h2></div>
          <button ref={closeButton} type="button" className={styles.icon} aria-label="Закрити кошик" onClick={requestClose}>
            <X aria-hidden size={21} />
          </button>
        </header>

        <div className={styles.body}>
          {removed ? (
            <p className={styles.notice}>
              <span role="status">Товар видалено.</span>
              <button ref={undoButton} type="button" onClick={() => {
                restoreItems([removed]); setRemoved(null); closeButton.current?.focus();
              }}>Повернути до кошика</button>
            </p>
          ) : null}

          {!hydrated ? <p role="status">Завантажуємо кошик…</p> : items.length ? (
            <>
              {loadingInventory ? <p className={styles.note} role="status">Перевіряємо ціни й наявність…</p> : null}
              {inventory.status === "error" ? <p className={styles.notice} role="alert">
                Не вдалося оновити кошик.
                <button type="button" onClick={inventory.retry}>Повторити</button>
              </p> : null}
              {inventory.changed && inventory.status === "ready" ? <p className={styles.note} role="status">Ціни або наявність оновлено.</p> : null}
              <ul className={styles.items}>
                {items.map((item) => (
                  <li key={item.id} className={styles.item}>
                    <span className={styles.media}>
                      {item.imageObjectKey ? <Image alt="" fill sizes="60px" src={publicMediaUrl(item.imageObjectKey)} />
                        : <PackageOpen aria-hidden size={25} strokeWidth={1.5} />}
                    </span>
                    <div className={styles.details}>
                      <Link href={`/product/${item.slug}`} onNavigate={() => close(false)}>{item.name}</Link>
                      <span>{item.inStock ? price.format(item.price * item.quantity) : "Немає в наявності"}</span>
                      <div className={styles.quantity} role="group" aria-label={`Кількість: ${item.name}`}>
                        <button type="button" aria-label={`Зменшити кількість: ${item.name}`}
                          disabled={!item.inStock || item.quantity <= 1} onClick={() => updateQuantity(item.id, item.quantity - 1)}>
                          <Minus aria-hidden size={15} />
                        </button>
                        <output aria-label={`Кількість товару ${item.name}`}>{item.quantity}</output>
                        <button type="button" aria-label={`Збільшити кількість: ${item.name}`}
                          disabled={!item.inStock || item.quantity >= Math.min(item.stockQuantity ?? MAX_CART_QUANTITY, MAX_CART_QUANTITY)}
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}>
                          <Plus aria-hidden size={15} />
                        </button>
                      </div>
                    </div>
                    <button type="button" aria-label={`Видалити ${item.name}`} className={styles.icon}
                      onClick={() => { setRemoved(item); removeItem(item.id); }}>
                      <Trash2 aria-hidden size={17} />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : <div className={styles.empty}>
            <PackageOpen aria-hidden size={44} strokeWidth={1.3} />
            <h3>Кошик порожній</h3>
            <p>Оберіть товари в каталозі, і вони з’являться тут.</p>
            <Link href="/catalog" onNavigate={() => close(false)}>Перейти до каталогу</Link>
          </div>}
        </div>

        <footer className={styles.footer}>
          {hydrated && items.length ? <>
            {totals.discount > 0 ? <p className={styles.subtotal}><span>{pricing.label}</span><span>−{price.format(totals.discount)}</span></p> : null}
            <p className={styles.subtotal}><span>{totals.discount > 0 ? "Товари зі знижкою" : "Товари, без знижок"}</span><strong>{price.format(totals.total)}</strong></p>
            {hasUnavailable ? <p className={styles.note}>Видаліть недоступні товари, щоб продовжити.</p> : null}
          </> : null}
          <div className={styles.actions}>
            <Link href="/cart" onNavigate={() => close(false)}>Відкрити повний кошик</Link>
            {canCheckout ? <Link className={styles.checkout} href="/checkout" onNavigate={() => close(false)}>
              До оформлення <ArrowRight aria-hidden size={17} />
            </Link> : null}
          </div>
        </footer>
      </div>
    </dialog>
  );
}
