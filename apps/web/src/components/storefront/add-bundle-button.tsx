"use client";

import { useState } from "react";

import { MAX_CART_LINES, type CartProduct } from "../../lib/cart";
import { useCart } from "./cart-provider";

export function AddBundleButton({ products }: { products: CartProduct[] }) {
  const { addItems, hydrated, items } = useCart();
  const [message, setMessage] = useState("");
  const missing = products.filter(({ id }) => !items.some((item) => item.id === id && item.inStock));
  const isFull = items.length + missing.filter(({ id }) => !items.some((item) => item.id === id)).length > MAX_CART_LINES;

  return (
    <div>
      <button
        className="store-primary-action"
        disabled={!hydrated || isFull || !missing.length}
        onClick={() => {
          addItems(missing.map((product) => ({ product, quantity: 1 })));
          setMessage("Усі товари набору додано до кошика.");
        }}
        type="button"
      >
        {hydrated && !missing.length ? "Набір у кошику" : "Додати набір до кошика"}
      </button>
      <p role="status">{isFull ? "Звільніть місце в кошику, щоб додати набір." : message}</p>
    </div>
  );
}
