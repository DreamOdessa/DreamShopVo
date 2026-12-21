"use client";

import { ChevronLeft, ChevronRight, Maximize2, PackageOpen, X } from "lucide-react";
import Image from "next/image";
import { useRef, useState, type KeyboardEvent, type TouchEvent } from "react";

type GalleryImage = {
  altText: string;
  url: string;
};

type ProductGalleryProps = {
  images: GalleryImage[];
  productName: string;
};

export function ProductGallery({
  images,
  productName,
}: ProductGalleryProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const origin = useRef<{ x: number; y: number } | null>(null);
  const [broken, setBroken] = useState<string[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selectedImage = images[selectedIndex] ?? images[0];
  const hasMultipleImages = images.length > 1;

  const selectPrevious = () => {
    setSelectedIndex((current) =>
      current === 0 ? images.length - 1 : current - 1,
    );
  };

  const selectNext = () => {
    setSelectedIndex((current) =>
      current === images.length - 1 ? 0 : current + 1,
    );
  };

  const gestures = {
    onKeyDown(event: KeyboardEvent) {
      if (!hasMultipleImages || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      if (event.key === "ArrowLeft") selectPrevious();
      else selectNext();
    },
    onTouchStart(event: TouchEvent) {
      const touch = event.touches[0];
      origin.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
    },
    onTouchCancel() { origin.current = null; },
    onTouchEnd(event: TouchEvent) {
      const start = origin.current;
      origin.current = null;
      if (!hasMultipleImages || !start || !event.changedTouches.length) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - start.x;
      if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(touch.clientY - start.y) * 1.5) return;
      if (dx < 0) selectNext();
      else selectPrevious();
    },
  };
  const available = selectedImage && !broken.includes(selectedImage.url);
  const controls = hasMultipleImages && (
    <>
      <button aria-label="Попереднє фото" className="product-gallery-arrow product-gallery-arrow-previous" onClick={selectPrevious} type="button">
        <ChevronLeft aria-hidden size={21} />
      </button>
      <button aria-label="Наступне фото" className="product-gallery-arrow product-gallery-arrow-next" onClick={selectNext} type="button">
        <ChevronRight aria-hidden size={21} />
      </button>
      <span className="product-gallery-count" aria-live="polite">
        {selectedIndex + 1} / {images.length}
      </span>
    </>
  );

  const photo = (large: boolean) => available ? (
    <Image
      key={selectedImage.url}
      alt={selectedImage.altText || productName}
      fill
      loading={large ? "lazy" : "eager"}
      sizes={large ? "100vw" : "(max-width: 760px) 100vw, 52vw"}
      src={selectedImage.url}
      onError={() => setBroken((urls) => [...urls, selectedImage.url])}
    />
  ) : (
    <div className="catalog-image-fallback">
      <PackageOpen aria-hidden size={42} strokeWidth={1.3} />
      <span>{selectedImage ? "Фото недоступне" : "Фото готується"}</span>
    </div>
  );

  return (
    <div className="product-gallery">
      <div className="product-gallery-main" {...gestures}>
        {photo(false)}
        {available && (
          <button className="gallery-expand" type="button" aria-label="Збільшити фото"
            onClick={() => dialog.current?.showModal()}>
            <Maximize2 aria-hidden size={20} />
          </button>
        )}
        {controls}
      </div>
      <dialog className="gallery-dialog" aria-label={productName} ref={dialog} {...gestures}>
        {photo(true)}
        <button className="gallery-close" type="button" aria-label="Закрити фото"
          onClick={() => dialog.current?.close()}>
          <X aria-hidden size={24} />
        </button>
        {controls}
      </dialog>

      {hasMultipleImages ? (
        <div className="product-gallery-thumbnails" aria-label="Фотографії товару">
          {images.map((image, index) => (
            <button
              aria-label={`Показати фото ${index + 1}`}
              aria-pressed={selectedIndex === index}
              key={image.url}
              onClick={() => setSelectedIndex(index)}
              type="button"
            >
              <Image
                alt=""
                fill
                sizes="72px"
                src={image.url}
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
