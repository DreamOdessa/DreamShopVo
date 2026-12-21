"use client";

import { ChevronLeft, ChevronRight, Maximize2, PackageOpen, X } from "lucide-react";
import Image, { getImageProps } from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent, type TouchEvent } from "react";

import styles from "./shop-journey.module.css";

type GalleryImage = {
  altText: string;
  url: string;
};

type ProductGalleryProps = {
  images: GalleryImage[];
  productName: string;
  productSlug?: string;
};

export function ProductGallery({ images, productName, productSlug }: ProductGalleryProps) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  const dialog = useRef<HTMLDialogElement>(null);
  const expand = useRef<HTMLButtonElement>(null);
  const nextArrow = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLDivElement>(null);
  const touch = useRef<{ identifier: number; x: number; y: number } | null>(null);
  const suppressClickUntil = useRef(0);
  const selectedIndex = index < images.length ? index : 0;
  const selectedImage = images[selectedIndex];
  const hasMultipleImages = images.length > 1;

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (!hasMultipleImages || connection?.saveData || /2g/.test(connection?.effectiveType ?? "")) return;
    const next = images[(selectedIndex + 1) % images.length];
    const timer = window.setTimeout(() => {
      if (document.visibilityState !== "visible") return;
      const { props } = getImageProps({
        alt: "",
        src: next.url,
        sizes: "(max-width: 760px) 100vw, 52vw",
        fill: true,
        unoptimized: process.env.NEXT_PUBLIC_E2E_MOCK === "1",
      });
      const image = new window.Image();
      image.fetchPriority = "low";
      if (props.sizes) image.sizes = props.sizes;
      if (props.srcSet) image.srcset = props.srcSet;
      image.src = props.src;
    }, 450);
    return () => window.clearTimeout(timer);
  }, [hasMultipleImages, images, selectedIndex]);

  const change = (direction: number) => {
    if (!hasMultipleImages) return;
    setIndex((i) => ((i < images.length ? i : 0) + direction + images.length) % images.length);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!hasMultipleImages || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      change(event.key === "ArrowLeft" ? -1 : 1);
    }
  };

  const onTouchStart = (event: TouchEvent<HTMLElement>) => {
    const start = event.touches[0];
    touch.current = start && event.touches.length === 1
      ? { identifier: start.identifier, x: start.clientX, y: start.clientY }
      : null;
  };
  const onTouchEnd = (event: TouchEvent<HTMLElement>) => {
    const start = touch.current;
    touch.current = null;
    if (!start || !hasMultipleImages) return;
    const end = Array.from(event.changedTouches).find((point) => point.identifier === start.identifier);
    if (!end) return;
    const deltaX = end.clientX - start.x;
    const deltaY = end.clientY - start.y;
    if (Math.abs(deltaX) >= 48 && Math.abs(deltaX) > Math.abs(deltaY) * 1.35) {
      suppressClickUntil.current = Date.now() + 260;
      change(deltaX > 0 ? -1 : 1);
    }
  };
  const touchHandlers = { onTouchStart, onTouchEnd, onTouchCancel: () => { touch.current = null; } };

  const renderPhoto = (fullscreen = false) =>
    selectedImage && !failed.has(selectedImage.url) ? (
      <Image
        key={selectedImage.url}
        className={styles.galleryImage}
        alt={selectedImage.altText || productName}
        fill
        loading={selectedIndex === 0 && !fullscreen ? "eager" : "lazy"}
        sizes={fullscreen ? "88vw" : "(max-width: 760px) 100vw, 52vw"}
        src={selectedImage.url}
        unoptimized={process.env.NEXT_PUBLIC_E2E_MOCK === "1"}
        onError={() => setFailed((current) => new Set(current).add(selectedImage.url))}
      />
    ) : (
      <div className={`catalog-image-fallback ${styles.galleryMissing}`}>
        <PackageOpen aria-hidden size={42} strokeWidth={1.3} />
        <span>{selectedImage ? "Не вдалося завантажити фото" : "Фото готується"}</span>
      </div>
    );

  const renderControls = (fullscreen = false) => images.length ? (
    <>
      {hasMultipleImages ? <>
        <button
          aria-label={fullscreen ? "Попереднє фото у перегляді" : "Попереднє фото"}
          className="product-gallery-arrow product-gallery-arrow-previous"
          onClick={() => change(-1)}
          type="button"
        >
          <ChevronLeft aria-hidden size={21} />
        </button>
        <button
          aria-label={fullscreen ? "Наступне фото у перегляді" : "Наступне фото"}
          className="product-gallery-arrow product-gallery-arrow-next"
          onClick={() => change(1)}
          ref={fullscreen ? undefined : nextArrow}
          type="button"
        >
          <ChevronRight aria-hidden size={21} />
        </button>
      </> : null}
      <span className="product-gallery-count" aria-live="polite">
        {selectedIndex + 1} / {images.length}
      </span>
    </>
  ) : null;

  return (
    <div className="product-gallery">
      <div
        className={`product-gallery-main ${styles.galleryTouch}`}
        data-product-hero={productSlug}
        data-empty={!images.length || undefined}
        onKeyDown={onKeyDown}
        ref={main}
        tabIndex={-1}
        {...touchHandlers}
      >
        {selectedImage && !failed.has(selectedImage.url) ? (
          <button
            aria-label={`Відкрити фото: ${productName}`}
            className={styles.galleryExpand}
            onClick={() => {
              if (Date.now() >= suppressClickUntil.current) dialog.current?.showModal();
            }}
            ref={expand}
            type="button"
          >
            {renderPhoto()}
            <span className={styles.galleryZoom}><Maximize2 aria-hidden size={19} /></span>
          </button>
        ) : renderPhoto()}
        {renderControls()}
      </div>

      {hasMultipleImages ? (
        <div className="product-gallery-thumbnails" role="group" aria-label="Фотографії товару">
          {images.map((image, i) => (
            <button
              aria-label={`Показати фото ${i + 1}`}
              aria-pressed={selectedIndex === i}
              key={`${image.url}-${i}`}
              onClick={() => setIndex(i)}
              type="button"
            >
              {failed.has(image.url) ? <PackageOpen aria-hidden size={18} /> : (
                <Image alt="" fill sizes="72px" src={image.url} unoptimized={process.env.NEXT_PUBLIC_E2E_MOCK === "1"} />
              )}
            </button>
          ))}
        </div>
      ) : null}

      <dialog
        aria-label={`Фото товару: ${productName}`}
        className={styles.galleryDialog}
        onClose={() => (expand.current ?? nextArrow.current ?? main.current)?.focus()}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
        onKeyDown={onKeyDown}
        ref={dialog}
      >
        <div className={`${styles.galleryDialogStage} ${styles.galleryTouch}`} {...touchHandlers}>
          {renderPhoto(true)}
          {renderControls(true)}
        </div>
        <button
          autoFocus
          aria-label="Закрити перегляд фото"
          className={styles.galleryClose}
          onClick={() => dialog.current?.close()}
          type="button"
        >
          <X aria-hidden size={23} />
        </button>
      </dialog>
    </div>
  );
}
