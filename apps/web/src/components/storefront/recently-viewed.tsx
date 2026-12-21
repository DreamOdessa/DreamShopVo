"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import styles from "./shopping-extras.module.css";

const key = "dreamshop_recent_v1";
type Entry = { name: string; slug: string };

function readHistory(): Entry[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw || raw.length > 12_000) return [];
    const data: unknown = JSON.parse(raw);
    const seen = new Set<string>();
    return Array.isArray(data) ? data.filter((item: unknown): item is Entry => {
      if (!item || typeof item !== "object") return false;
      const { name, slug } = item as Partial<Entry>;
      if (typeof name !== "string" || !name || name.length > 250 ||
          typeof slug !== "string" || slug.length > 180 ||
          !/^[\p{L}\p{N}]+(?:[-_.][\p{L}\p{N}]+)*$/u.test(slug) ||
          seen.has(slug)) return false;
      seen.add(slug);
      return true;
    }).slice(0, 8) : [];
  } catch {
    return [];
  }
}

export function RecentlyViewed({ current }: { current: Entry }) {
  const [past, setPast] = useState<Entry[]>([]);
  const { name, slug } = current;

  useEffect(() => {
    const previous = readHistory().filter((entry) => entry.slug !== slug);
    setPast(previous);
    try {
      localStorage.setItem(key, JSON.stringify([{ name, slug }, ...previous].slice(0, 8)));
    } catch {
      // Local history is optional and never blocks the product.
    }
  }, [name, slug]);

  if (!past.length) return null;
  return (
    <section className="catalog-section" aria-labelledby="recent-heading">
      <div className="catalog-section-heading">
        <h2 id="recent-heading">Нещодавно переглянуті</h2>
        <button className={styles.quietButton} type="button" onClick={() => {
          try { localStorage.removeItem(key); } catch {}
          setPast([]);
        }}>Очистити історію</button>
      </div>
      <ul className={styles.recentList}>
        {past.map((entry) => (
          <li key={entry.slug}><Link href={`/product/${encodeURIComponent(entry.slug)}`}>{entry.name}</Link></li>
        ))}
      </ul>
    </section>
  );
}
