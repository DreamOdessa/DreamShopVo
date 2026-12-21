"use client";

import { useRef, useState, useTransition } from "react";

import {
  removeProductImage,
  reorderProductMedia,
  saveProductImage,
  type MediaActionResult,
  type ProductImageSlot,
} from "./media-actions";
import styles from "./catalog-editor.module.css";
import { MediaSlotEditor } from "./media-slot-editor";

type ProductImage = {
  altText: string;
  objectKey: string;
  slot: ProductImageSlot;
  url: string;
};

type ProductImageManagerProps = {
  apiUrl: string;
  images: ProductImage[];
  productId: string;
  productName: string;
  reorderEnabled: boolean;
};

const PRODUCT_SLOTS: Array<{
  label: string;
  slot: ProductImageSlot;
}> = [
  { label: "Головне фото", slot: 0 },
  { label: "Додаткове фото 1", slot: 1 },
  { label: "Додаткове фото 2", slot: 2 },
];

export function ProductImageManager({
  apiUrl,
  images,
  productId,
  productName,
  reorderEnabled,
}: ProductImageManagerProps) {
  const dragOrigin = useRef<ProductImageSlot | null>(null);
  const [dragTarget, setDragTarget] = useState<ProductImageSlot | null>(null);
  const [result, setResult] = useState<MediaActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  function move(fromSlot: ProductImageSlot, toSlot: ProductImageSlot) {
    const source = images.find((image) => image.slot === fromSlot);
    const target = images.find((image) => image.slot === toSlot);
    if (!reorderEnabled || pending || !source || fromSlot === toSlot) return;
    setResult(null);
    startTransition(async () => {
      try {
        setResult(await reorderProductMedia({
          productId,
          fromSlot,
          toSlot,
          sourceKey: source.objectKey,
          targetKey: target?.objectKey ?? null,
        }));
      } catch {
        setResult({ status: "error", message: "Порядок не збережено. Спробуйте ще раз." });
      }
    });
  }

  function endDrag() {
    dragOrigin.current = null;
    setDragTarget(null);
  }

  return (
    <>
      {reorderEnabled && images.length > 0 && <p>Перетягніть фото в інший слот або скористайтеся кнопками переміщення.</p>}
      <p aria-live="polite" role={result?.status === "error" ? "alert" : "status"}>{result?.message}</p>
      <div className={`admin-media-slots ${styles.productImages}`} aria-busy={pending}>
        {PRODUCT_SLOTS.map(({ label, slot }) => {
          const currentImage = images.find((image) => image.slot === slot) ?? null;

          return (
            <section
              aria-label={label}
              className={`admin-photo-order${dragTarget === slot ? " is-drop-target" : ""}`}
              key={slot}
              onDragOver={(event) => {
                if (dragOrigin.current === null || dragOrigin.current === slot) return;
                event.preventDefault();
                setDragTarget(slot);
              }}
              onDragLeave={(event) => {
                if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
                  setDragTarget(null);
                }
              }}
              onDrop={(event) => {
                const source = dragOrigin.current;
                if (source === null) return;
                event.preventDefault();
                endDrag();
                move(source, slot);
              }}
            >
              {reorderEnabled && currentImage && (
                <div className="admin-photo-order-tools">
                  <span
                    aria-hidden
                    draggable={!pending}
                    onDragStart={(event) => {
                      dragOrigin.current = slot;
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", String(slot));
                    }}
                    onDragEnd={endDrag}
                  >Перетягнути фото</span>
                  {slot > 0 && <button type="button" disabled={pending} onClick={() => move(slot, (slot - 1) as ProductImageSlot)}
                    aria-label={`Перемістити раніше: ${label}`}>↑</button>}
                  {slot < 2 && <button type="button" disabled={pending} onClick={() => move(slot, (slot + 1) as ProductImageSlot)}
                    aria-label={`Перемістити пізніше: ${label}`}>↓</button>}
                </div>
              )}
              <MediaSlotEditor
                apiUrl={apiUrl}
                compact={slot !== 0}
                currentImage={currentImage}
                entityName={productName}
                key={currentImage?.objectKey ?? `empty-${slot}`}
                label={label}
                onRegister={(image) => saveProductImage({ ...image, productId, slot })}
                onRemove={() => removeProductImage(productId, slot)}
                scope="products"
              />
            </section>
          );
        })}
      </div>
    </>
  );
}
