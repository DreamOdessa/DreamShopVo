"use client";

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, useEffect, useRef, useState } from "react";

import { publicMediaUrl } from "../../lib/media-url";
import { firstProductPhoto } from "../../lib/product-media";
import { ORANGE_SHOWCASE_POSITIONS } from "./orange-showcase-config";
import { CategoryShowcaseArt, categoryComposition } from "./category-showcase-art";
import styles from "./category-showcase.module.css";

type ShowcaseMedia = { objectKey: string; sortOrder: number };

export type OrangeShowcaseCategory = {
  cover: ShowcaseMedia | null;
  showcase?: ShowcaseMedia | null;
  href: string;
  id: string;
  name: string;
  products: Array<{ images: ShowcaseMedia[] }>;
  slug: string;
};

function ShowcaseScene({ category, phase }: {
  category: OrangeShowcaseCategory;
  phase: "still" | "entering" | "leaving";
}) {
  const composition = categoryComposition(category.slug);
  const photo = category.showcase ?? category.cover ?? category.products
    .map(({ images }) => firstProductPhoto(images, ({ sortOrder }) => sortOrder))
    .find(Boolean);

  return (
    <div
      aria-hidden={phase === "leaving" || undefined}
      className={`orange-category-showcase-scene ${phase !== "leaving" ? "is-active" : ""} ${styles.scene}`}
      data-composition={composition}
      data-motion-phase={phase}
      data-showcase-scene
    >
      <span className={styles.sceneWash} aria-hidden="true" />
      <h2 data-scene-title>{category.name}</h2>
      <div aria-hidden="true" className={styles.accentLane}>
        {ORANGE_SHOWCASE_POSITIONS.map((pose, index) => (
          <div
            aria-hidden="true"
            className={`orange-category-showcase-decoration ${styles.accent} is-${pose.depth}`}
            data-mobile-hidden={pose.mobile ? undefined : true}
            key={index}
            style={{
              "--orange-decoration-rotation": `${pose.rotation}deg`,
              "--orange-decoration-scale": pose.scale,
              "--orange-decoration-x": pose.x,
              "--orange-decoration-y": pose.y,
              "--orange-decoration-mobile-x": pose.mobile?.x,
              "--orange-decoration-mobile-y": pose.mobile?.y,
            } as CSSProperties}
          >
            <CategoryShowcaseArt composition={composition} accent />
          </div>
        ))}
      </div>
      <div className={`orange-category-showcase-central-object is-category-product ${styles.artPosition}`} aria-hidden="true">
        <span className={`orange-category-showcase-central-media ${phase !== "leaving" ? "is-active" : ""} ${styles.media}`}>
          <span className={styles.motif}>
            <CategoryShowcaseArt composition={composition} />
          </span>
          {photo && (
            <Image
              alt=""
              className={styles.photo}
              fill
              onError={(event) => { event.currentTarget.hidden = true; }}
              sizes="(max-width: 760px) 62vw, 430px"
              src={publicMediaUrl(photo.objectKey)}
              unoptimized={process.env.NEXT_PUBLIC_E2E_MOCK === "1"}
            />
          )}
        </span>
      </div>
    </div>
  );
}

export function OrangeCategoryShowcase({ categories }: { categories: OrangeShowcaseCategory[] }) {
  const [motion, setMotion] = useState<{
    activeId?: string;
    outgoingId?: string;
    direction: -1 | 1;
  }>({ activeId: categories[0]?.id, direction: 1 });
  useEffect(() => {
    if (!motion.outgoingId) return;
    const timer = window.setTimeout(() => {
      setMotion((current) => current === motion ? { ...current, outgoingId: undefined } : current);
    }, 420);
    return () => window.clearTimeout(timer);
  }, [motion]);
  const touchStart = useRef<{ id: number; x: number; y: number } | null>(null);
  const lastSwipe = useRef<number | null>(null);
  const activeIndex = Math.max(0, categories.findIndex(({ id }) => id === motion.activeId));
  const category = categories[activeIndex];
  if (!category) return null;

  const outgoing = categories.find(({ id }) => id === motion.outgoingId);
  function go(direction: -1 | 1) {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setMotion((previous) => {
      const current = Math.max(0, categories.findIndex((row) => row.id === previous.activeId));
      const target = categories[current + direction];
      if (!target) return previous;
      return {
        activeId: target.id,
        outgoingId: reduceMotion ? undefined : categories[current]?.id,
        direction,
      };
    });
  }

  return (
    <section
      aria-label="Добірка категорій"
      className={`orange-category-showcase ${styles.showcase}`}
      data-direction={motion.direction === 1 ? "next" : "previous"}
      id="home-categories"
      onKeyDown={(event) => {
        if (event.altKey || event.metaKey || event.ctrlKey || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
        event.preventDefault();
        go(event.key === "ArrowLeft" ? -1 : 1);
      }}
      tabIndex={0}
    >
      <div
        className="orange-category-showcase-canvas"
        onClickCapture={(event) => {
          if (event.detail > 0 && lastSwipe.current !== null && performance.now() - lastSwipe.current < 400) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        onTouchStart={(event) => {
          lastSwipe.current = null;
          const touch = event.touches[0];
          touchStart.current = event.touches.length === 1
            ? { id: touch.identifier, x: touch.clientX, y: touch.clientY }
            : null;
        }}
        onTouchCancel={() => { touchStart.current = null; }}
        onTouchEnd={(event) => {
          const start = touchStart.current;
          touchStart.current = null;
          if (!start) return;
          const touch = Array.from(event.changedTouches).find(({ identifier }) => identifier === start.id);
          if (!touch) return;
          const dx = touch.clientX - start.x;
          const dy = touch.clientY - start.y;
          if (Math.abs(dx) >= 46 && Math.abs(dx) > Math.abs(dy) * 1.5) {
            lastSwipe.current = performance.now();
            go(dx < 0 ? 1 : -1);
          }
        }}
      >
        <p className="orange-category-showcase-kicker">Категорії DreamShop</p>
        <a className="orange-category-showcase-skip" href="#home-products">
          До товарів <ArrowDown aria-hidden size={15} />
        </a>
        <p className="orange-category-showcase-step" aria-hidden="true">
          <strong>{String(activeIndex + 1).padStart(2, "0")}</strong>
          <span>/{String(categories.length).padStart(2, "0")}</span>
        </p>

        {outgoing && <ShowcaseScene category={outgoing} key={outgoing.id} phase="leaving" />}
        <ShowcaseScene category={category} key={category.id} phase={outgoing ? "entering" : "still"} />
        <Link
          aria-label={`Перейти до категорії ${category.name}`}
          className={`orange-category-showcase-central-object is-category-product ${styles.clickTarget}`}
          href={category.href}
        />


        {categories.length > 1 && (
          <div className="orange-category-showcase-controls" role="group" aria-label="Керування категоріями">
            <button
              aria-label="Попередня категорія"
              aria-disabled={activeIndex === 0}
              onClick={() => go(-1)}
              type="button"
            >
              <ArrowLeft aria-hidden size={18} />
            </button>
            <button
              aria-label="Наступна категорія"
              aria-disabled={activeIndex === categories.length - 1}
              onClick={() => go(1)}
              type="button"
            >
              <ArrowRight aria-hidden size={18} />
            </button>
          </div>
        )}
        <Link className="orange-category-showcase-link" href={category.href}>
          Перейти до категорії <ArrowUpRight aria-hidden size={17} />
        </Link>
      </div>
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {activeIndex + 1} з {categories.length}: {category.name}
      </p>
    </section>
  );
}
