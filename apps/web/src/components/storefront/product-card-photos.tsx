"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";

import styles from "./shopping-extras.module.css";

type Photo = { alt: string; src: string };

export function ProductCardPhotos({ photos, name, eager }: { photos: Photo[]; name: string; eager: boolean }) {
  const [index, setIndex] = useState(0);
  const [preview, setPreview] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const touch = useRef<{ id: number; x: number; y: number } | null>(null);
  const usable = photos.filter((photo) => !failed.includes(photo.src));
  const active = (preview && index === 0 && usable.length > 1) ? 1 : index % Math.max(usable.length, 1);
  const current = usable[active];
  const step = (direction: number) => {
    if (usable.length < 2) return;
    setPreview(false);
    setIndex((active + direction + usable.length) % usable.length);
  };

  return (
    <div
      className={styles.cardPhotoSlider}
      onPointerEnter={(event) => { if (event.pointerType === "mouse" && event.target === event.currentTarget) setPreview(true); }}
      onPointerLeave={() => setPreview(false)}
      onTouchStart={(event) => {
        const point = event.touches[0];
        touch.current = event.touches.length === 1 && point ? { id: point.identifier, x: point.clientX, y: point.clientY } : null;
      }}
      onTouchCancel={() => { touch.current = null; }}
      onTouchEnd={(event) => {
        const start = touch.current;
        touch.current = null;
        if (!start) return;
        const end = Array.from(event.changedTouches).find((point) => point.identifier === start.id);
        if (!end) return;
        const x = end.clientX - start.x;
        const y = end.clientY - start.y;
        if (Math.abs(x) >= 38 && Math.abs(x) > 1.35 * Math.abs(y)) step(x > 0 ? -1 : 1);
      }}
    >
      {current ? <Image
        key={current.src}
        alt={current.alt || name}
        fill
        fetchPriority={eager && active === 0 ? "high" : "auto"}
        loading={eager ? "eager" : "lazy"}
        sizes="(max-width: 359px) 100vw, (max-width: 900px) 50vw, 25vw"
        src={current.src}
        unoptimized={process.env.NEXT_PUBLIC_E2E_MOCK === "1"}
        onError={() => setFailed((values) => [...values, current.src])}
      /> : <div className="catalog-image-fallback">Фото готується</div>}
      {usable.length > 1 ? (
        <div className={styles.cardPhotoControls} role="group" aria-label={`Фотографії: ${name}`}>
          <button type="button" onClick={() => step(-1)} aria-label="Попереднє фото"><ChevronLeft aria-hidden size={16} /></button>
          <span aria-live="polite">{active + 1} / {usable.length}</span>
          <button type="button" onClick={() => step(1)} aria-label="Наступне фото"><ChevronRight aria-hidden size={16} /></button>
        </div>
      ) : null}
    </div>
  );
}
