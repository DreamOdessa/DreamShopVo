"use client";

import { ShoppingBag } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type MouseEvent, useCallback, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { CartDrawer } from "./cart-drawer";
import { useCart } from "./cart-provider";

export function CartLink() {
  const { hydrated, itemCount } = useCart();
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const id = useId();
  const anchor = useRef<HTMLAnchorElement>(null);
  const open = openPath !== null && openPath === pathname;
  const visibleCount = Math.min(itemCount, 99);

  const close = useCallback((restoreFocus: boolean) => {
    setOpenPath(null);
    if (restoreFocus) {
      requestAnimationFrame(() => anchor.current?.focus({ preventScroll: true }));
    }
  }, []);

  function openDrawer(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.altKey ||
      event.ctrlKey || event.metaKey || event.shiftKey ||
      typeof HTMLDialogElement === "undefined" || !HTMLDialogElement.prototype.showModal) return;
    event.preventDefault();
    setOpenPath(pathname);
  }

  return (
    <>
      <Link ref={anchor} className="icon-button cart-link" href="/cart" title="Кошик"
        aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={openDrawer}>
        <ShoppingBag aria-hidden size={21} strokeWidth={1.8} />
        {hydrated && itemCount > 0 ? (
          <span aria-hidden className="cart-count">
            {visibleCount}
            {itemCount > 99 ? "+" : ""}
          </span>
        ) : null}
        <span className="sr-only">
          Кошик{hydrated && itemCount ? `, товарів: ${itemCount}` : ""}
        </span>
      </Link>
      {open ? createPortal(<CartDrawer id={id} close={close} />, document.body) : null}
    </>
  );
}
