"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { refreshCartProducts } from "../../app/(store)/cart/actions";
import { cartItemsMatch, reconcileCartItems } from "../../lib/cart";
import { useCart } from "./cart-provider";

type SyncStatus = "error" | "idle" | "loading" | "ready";

export function useCartInventorySync() {
  const { hydrated, items, syncItems } = useCart();
  const [attempt, setAttempt] = useState(0);
  const [changed, setChanged] = useState(false);
  const [status, setStatus] = useState<SyncStatus>("idle");
  const currentItemsRef = useRef(items);
  currentItemsRef.current = items;
  const productIds = useMemo(
    () => items.map(({ id }) => id).sort(),
    [items],
  );
  const productIdKey = productIds.join(",");

  useEffect(() => {
    if (!hydrated) {
      setStatus("idle");
      return;
    }

    if (!productIdKey) {
      setChanged(false);
      setStatus("ready");
      return;
    }

    let cancelled = false;
    const ids = productIdKey.split(",");

    setStatus("loading");

    const timeout = window.setTimeout(() => {
      cancelled = true;
      setStatus("error");
    }, 12_000);

    void (async () => {
      try {
        const result = await refreshCartProducts(ids);
        if (cancelled) return;
        if (result.status === "error") {
          setStatus("error");
          return;
        }

        const currentItems = currentItemsRef.current;
        const nextItems = reconcileCartItems(currentItems, result.products);

        setChanged(!cartItemsMatch(currentItems, nextItems));
        syncItems(result.products);
        setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      } finally {
        window.clearTimeout(timeout);
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [attempt, hydrated, productIdKey, syncItems]);

  const retry = useCallback(() => {
    setAttempt((current) => current + 1);
  }, []);

  return { changed, retry, status };
}
