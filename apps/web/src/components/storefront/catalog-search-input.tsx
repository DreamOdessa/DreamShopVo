"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";

import { normalizeCatalogSearch } from "../../lib/catalog-filters";
import styles from "./shop-journey.module.css";

type Suggestion = { id: string; name: string; slug: string };

export function CatalogSearchInput({
  initialValue = "",
  id,
  placeholder,
  label,
}: { initialValue?: string; id?: string; placeholder: string; label?: string }) {
  const listId = useId();
  const [query, setQuery] = useState(initialValue);
  const [focused, setFocused] = useState(false);
  const [result, setResult] = useState<{ query: string; items: Suggestion[] } | null>(null);
  const normalized = normalizeCatalogSearch(query);
  const visible = focused && result?.query === normalized && result.items.length > 0;

  useEffect(() => { setQuery(initialValue); }, [initialValue]);
  useEffect(() => {
    if (!focused || normalized.length < 2 || result?.query === normalized) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: normalized });
        const response = await fetch(`/api/catalog-suggestions?${params}`, {
          signal: controller.signal,
        });
        if (!response.ok) return;
        const { items } = await response.json() as { items: Suggestion[] };
        if (!controller.signal.aborted) setResult({ query: normalized, items });
      } catch {
        // Search still works normally if the suggestions are unavailable.
      }
    }, 280);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [focused, normalized, result?.query]);

  return (
    <div
      className={styles.suggestionRoot}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && visible) {
          event.stopPropagation();
          setFocused(false);
          if (event.target instanceof HTMLElement) {
            event.currentTarget.querySelector("input")?.focus();
          }
        }
      }}
    >
      <input
        aria-label={label}
        aria-describedby={visible ? listId : undefined}
        id={id}
        name="q"
        type="search"
        value={query}
        maxLength={80}
        placeholder={placeholder}
        autoComplete="off"
        onFocus={() => setFocused(true)}
        onChange={(event) => {
          setFocused(true);
          setQuery(event.target.value);
        }}
      />
      {visible && result ? (
        <div className={styles.suggestions}>
          <p id={listId} className="sr-only" role="status">Підказок: {result.items.length}</p>
          <ul aria-label="Підказки пошуку">
            {result.items.map(({ id: itemId, name, slug }) => (
              <li key={itemId}>
                <Link href={`/product/${encodeURIComponent(slug)}`} onClick={() => setFocused(false)}>{name}</Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
