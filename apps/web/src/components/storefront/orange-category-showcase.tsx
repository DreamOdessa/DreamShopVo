"use client";

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, ImageOff } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, useRef, useState } from "react";

import { publicMediaUrl } from "../../lib/media-url";
import { firstProductPhoto } from "../../lib/product-media";
import { ORANGE_SHOWCASE_POSITIONS } from "./orange-showcase-config";

type ShowcaseMedia = { objectKey: string; sortOrder: number };

export type OrangeShowcaseCategory = {
  cover: ShowcaseMedia | null;
  href: string;
  id: string;
  name: string;
  products: Array<{ images: ShowcaseMedia[] }>;
  slug: string;
};

// Illustrations are scoped to exact catalog slugs and are never used
// to construct category rows or as photographs of individual products.
const chipsArt = ["/showcase/orange/chips.webp", "/showcase/orange/chips-2.webp", "/showcase/orange/chips-3.webp"];
const powderArt = ["/showcase/orange/powder.webp", "/showcase/orange/powder-2.webp"];

function editorialArt(slug: string): string[] {
  switch (slug) {
    case "chips":
    case "fruit-chips":
      return chipsArt;
    case "powder":
    case "fruit-powders":
      return powderArt;
    case "decorations":
    case "cocktail-decorations":
      return ["/showcase/fallback/cocktail-garnish.webp"];
    case "dried-flowers":
      return ["/showcase/fallback/dried-flowers.webp"];
    case "natural-teas":
      return ["/showcase/fallback/herbal-tea.webp"];
    default:
      return [];
  }
}

export function OrangeCategoryShowcase({ categories }: { categories: OrangeShowcaseCategory[] }) {
  const [activeId, setActiveId] = useState(categories[0]?.id);
  const touchStart = useRef<{ id: number; x: number; y: number } | null>(null);
  const lastSwipe = useRef<number | null>(null);
  const activeIndex = Math.max(0, categories.findIndex(({ id }) => id === activeId));
  const category = categories[activeIndex];
  if (!category) return null;

  const productPhoto = category.products
    .map(({ images }) => firstProductPhoto(images, ({ sortOrder }) => sortOrder))
    .find(Boolean);
  const illustrations = editorialArt(category.slug);
  const photo = productPhoto ?? category.cover;
  const imageSrc = photo ? publicMediaUrl(photo.objectKey) : illustrations[0];
  const decorations = illustrations.length > 1
    ? illustrations
    : [];

  function go(direction: -1 | 1) {
    setActiveId((id) => {
      const current = Math.max(0, categories.findIndex((row) => row.id === id));
      return categories[current + direction]?.id ?? categories[current]?.id;
    });
  }

  return (
    <section
      aria-label="Добірка категорій"
      className="orange-category-showcase"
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

        <div className="orange-category-showcase-scene is-active" data-showcase-scene key={category.id}>
          <h2 data-scene-title>{category.name}</h2>
          {decorations.length > 0 && ORANGE_SHOWCASE_POSITIONS.map((pose, index) => (
            <div
              aria-hidden="true"
              className={`orange-category-showcase-decoration is-${pose.depth}`}
              data-mobile-hidden={pose.mobileHidden ? "true" : undefined}
              key={index}
              style={{
                "--orange-decoration-rotation": `${pose.rotation}deg`,
                "--orange-decoration-scale": pose.scale,
                "--start-x": `calc((${pose.exitX} - ${pose.x}) * .15)`,
                "--start-y": `calc((${pose.exitY} - ${pose.y}) * .15)`,
                "--orange-decoration-x": pose.x,
                "--orange-decoration-y": pose.y,
              } as CSSProperties}
            >
              <Image alt="" fill sizes="(max-width: 760px) 18vw, 132px" src={decorations[index % decorations.length]} />
            </div>
          ))}
        </div>

        <Link
          aria-label={`Перейти до категорії ${category.name}`}
          className="orange-category-showcase-central-object is-category-product"
          href={category.href}
        >
          <span className="orange-category-showcase-central-media is-active" key={category.id}>
            {imageSrc ? (
              <Image alt="" className="orange-category-showcase-art" fill sizes="(max-width: 760px) 62vw, 430px" src={imageSrc} />
            ) : (
              <span aria-hidden="true" className="orange-category-showcase-no-art">
                <ImageOff size={34} strokeWidth={1.3} /> Фото готується
              </span>
            )}
          </span>
        </Link>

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
