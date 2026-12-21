"use client";

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";

import { ORANGE_SHOWCASE_POSITIONS } from "./orange-showcase-config";
import { categoryComposition } from "./category-showcase-art";
import { ShowcaseBurst } from "./showcase-burst";
import styles from "./category-showcase.module.css";

const artwork = {

  chips: ["whole-orange", "slice"],
  powders: ["ripe-strawberry"],
  sweets: [
    "pastila-pyramid", "lollipop-strawberry", "candy-purple", "candy-berry",
    "lollipop-pineapple", "candy-blue",
  ],
  syrups: [
    "syrup-1l", "sample-lavender", "sample-cucumber", "sample-barberry",
    "sample-cream", "sample-rose", "sample-strawberry",
  ],
  flowers: ["flower", "petal"],
  tea: ["mango-tea"],
  garnish: ["cocktail-picks", "mini-clip", "duck-pick", "copper-pearls"],
};

const categories = [
  { id: "chips", name: "Фруктові чипси" },
  { id: "syrups", name: "Сиропи" },
  { id: "powders", name: "Фруктові пудри" },
  { id: "sweets", name: "Солодощі" },
  { id: "flowers", name: "Сухоцвіти" },
  { id: "tea", name: "Натуральні чаї" },
  { id: "garnish", name: "Прикраси для коктейлів" },
] as const;

function ShowcaseScene({ category, phase }: {
  category: typeof categories[number];
  phase: "still" | "entering" | "leaving";
}) {
  const composition = category.id;
  const [center, ...pieces] = artwork[composition];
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
      {composition === "tea" || composition === "powders" ? (
        <ShowcaseBurst kind={composition} />
      ) : (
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
              {pieces.length > 0 && (
                <Image alt="" fill unoptimized src={`/showcase/${pieces[index % pieces.length]}.webp`} />
              )}
            </div>
          ))}
        </div>
      )}
      <div className={`orange-category-showcase-central-object is-category-product ${styles.artPosition}`} aria-hidden="true">
        <span className={`orange-category-showcase-central-media ${phase !== "leaving" ? "is-active" : ""} ${styles.media}`}>
          <Image alt="" fill unoptimized className={styles.cutout} src={`/showcase/${center}.webp`} />
        </span>
      </div>
    </div>
  );
}

const subscribe = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

export function OrangeCategoryShowcase({ slugs, skipToProducts }: { slugs: string[]; skipToProducts: boolean }) {
  const hydrated = useSyncExternalStore(subscribe, clientReady, serverReady);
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
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = section.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      node.dataset.inView = "true";
      observer.disconnect();
    }, { threshold: 0.3 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const touchStart = useRef<{ id: number; x: number; y: number } | null>(null);
  const lastSwipe = useRef<number | null>(null);
  const activeIndex = Math.max(0, categories.findIndex(({ id }) => id === motion.activeId));
  const category = categories[activeIndex];
  const slug = slugs.find((value) => categoryComposition(value) === category.id);
  const href = slug ? `/catalog/${encodeURIComponent(slug)}` : "/catalog";
  const outgoing = categories.find(({ id }) => id === motion.outgoingId);
  const track = useRef<HTMLDivElement>(null);

  function select(index: number, reduced = false) {
    if (index === activeIndex || !categories[index]) return;
    setMotion({
      activeId: categories[index].id,
      outgoingId: reduced ? undefined : category.id,
      direction: index > activeIndex ? 1 : -1,
    });
  }

  const syncScroll = useEffectEvent(() => {
    const rail = track.current;
    const panel = section.current;
    if (!rail || !panel) return;
    const distance = rail.offsetHeight - panel.offsetHeight;
    if (distance <= 0) return;
    const progress = Math.min(1, Math.max(0, -rail.getBoundingClientRect().top / distance));
    select(Math.round(progress * (categories.length - 1)));
  });

  useEffect(() => {
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        syncScroll();
      });
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  function go(direction: -1 | 1) {
    const index = activeIndex + direction;
    const rail = track.current;
    const panel = section.current;
    if (!categories[index] || !rail || !panel) return;
    const distance = rail.offsetHeight - panel.offsetHeight;
    if (distance > 0) {
      const top = scrollY + rail.getBoundingClientRect().top + distance * index / (categories.length - 1);
      window.scrollTo({ top, behavior: "instant" });
    }
    select(index, distance <= 0);
  }

  return (
    <div ref={track} className={styles.track}>
    <section
      ref={section}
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
        <a className="orange-category-showcase-skip" href={skipToProducts ? "#home-products" : "/catalog"}>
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
          href={href}
        />


        {categories.length > 1 && (
          <div className="orange-category-showcase-controls" role="group" aria-label="Керування категоріями">
            <button
              aria-label="Попередня категорія"
              disabled={!hydrated}
              aria-disabled={activeIndex === 0}
              onClick={() => go(-1)}
              type="button"
            >
              <ArrowLeft aria-hidden size={18} />
            </button>
            <button
              aria-label="Наступна категорія"
              disabled={!hydrated}
              aria-disabled={activeIndex === categories.length - 1}
              onClick={() => go(1)}
              type="button"
            >
              <ArrowRight aria-hidden size={18} />
            </button>
          </div>
        )}
        <Link className="orange-category-showcase-link" href={href}>
          Перейти до категорії <ArrowUpRight aria-hidden size={17} />
        </Link>
      </div>
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {activeIndex + 1} з {categories.length}: {category.name}
      </p>
    </section>
    </div>
  );
}
