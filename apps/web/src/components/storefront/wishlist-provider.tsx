"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { readWishlistSnapshot } from "../../app/(store)/wishlist/actions";

type WishlistContextValue = {
  ids: ReadonlySet<string> | null;
  pending: boolean;
  update: (id: string, wishlisted: boolean) => void;
};

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const storefront = Boolean(pathname && !/^\/(?:admin|auth)(?:\/|$)/.test(pathname));
  const [ids, setIds] = useState<ReadonlySet<string> | null>(null);
  const [pending, setPending] = useState(true);
  const changes = useRef(new Map<string, boolean>());

  useEffect(() => {
    if (!storefront) {
      changes.current.clear();
      setIds(null);
      setPending(true);
      return;
    }

    let active = true;
    const timeout = window.setTimeout(() => {
      if (active) setPending(false);
    }, 8_000);

    void readWishlistSnapshot()
      .then((snapshot) => {
        if (!active || !snapshot.available) return;
        const next = new Set(snapshot.productIds);
        for (const [id, wishlisted] of changes.current) {
          if (wishlisted) next.add(id);
          else next.delete(id);
        }
        setIds(next);
      })
      .catch(() => {
        // The product button can keep its server-provided fallback state.
      })
      .finally(() => {
        window.clearTimeout(timeout);
        if (active) setPending(false);
      });

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [storefront]);

  const update = useCallback((id: string, wishlisted: boolean) => {
    changes.current.set(id, wishlisted);
    setIds((current) => {
      if (!current) return current;
      const next = new Set(current);
      if (wishlisted) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const value = useMemo(() => ({ ids, pending, update }), [ids, pending, update]);

  return <WishlistContext value={value}>{children}</WishlistContext>;
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) throw new Error("useWishlist requires WishlistProvider");
  return context;
}
