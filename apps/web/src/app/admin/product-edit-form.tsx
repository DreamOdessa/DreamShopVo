"use client";

import { LoaderCircle, Save, Trash2 } from "lucide-react";
import Image from "next/image";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";

import {
  initialAdminActionState,
  type AdminActionState,
} from "./action-state";
import { deleteProduct, updateProduct } from "./actions";

type ProductEditFormProps = {
  previewImage?: { altText: string; url: string };
  categories: Array<{
    id: string;
    name: string;
  }>;
  product: {
    categoryId: string;
    description: string;
    excludeFromDiscounts: boolean;
    id: string;
    ingredients: string[];
    inStock: boolean;
    isActive: boolean;
    isPopular: boolean;
    name: string;
    organic: boolean;
    originalPrice: number | null;
    price: number;
    slug: string;
    sortOrder: number;
    stockQuantity: number | null;
    weight: string | null;
  };
};

function previewFrom(data: FormData) {
  return {
    name: String(data.get("name") ?? ""),
    price: String(data.get("price") ?? ""),
    description: String(data.get("description") ?? ""),
    weight: String(data.get("weight") ?? ""),
  };
}

export function ProductEditForm({
  categories,
  previewImage,
  product,
}: ProductEditFormProps) {
  const [updateState, updateAction, updatePending] = useActionState<
    AdminActionState,
    FormData
  >(updateProduct, initialAdminActionState);
  const [deleteState, deleteAction, deletePending] = useActionState<
    AdminActionState,
    FormData
  >(deleteProduct, initialAdminActionState);

  const formRef = useRef<HTMLFormElement>(null);
  const savedValues = useRef("");
  const submittedValues = useRef("");
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState<ReturnType<typeof previewFrom> | null>(null);

  useEffect(() => {
    if (formRef.current) {
      const current = JSON.stringify([...new FormData(formRef.current).entries()]);
      if (!savedValues.current) savedValues.current = current;
      if (updateState.status === "success" && submittedValues.current) {
        savedValues.current = submittedValues.current;
      }
      setDirty(current !== savedValues.current);
    }
  }, [updateState]);

  useEffect(() => {
    if (!dirty) return;
    const leaveMessage = "У формі є незбережені зміни. Залишити сторінку?";
    const unload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const follow = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank" || link.hasAttribute("download")) return;
      const current = new URL(window.location.href);
      if (link.origin === current.origin && link.pathname === current.pathname && link.search === current.search) return;
      if (!window.confirm(leaveMessage)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", follow, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", follow, true);
    };
  }, [dirty]);

  return (
    <div className="admin-edit-stack">
      <form action={updateAction} className="admin-form" ref={formRef} data-unsaved={dirty || undefined}
        onChange={(event) => {
          const data = new FormData(event.currentTarget);
          setDirty(JSON.stringify([...data.entries()]) !== savedValues.current);
          if (preview) setPreview(previewFrom(data));
        }}
        onSubmit={(event) => {
          event.preventDefault();
          if (!updatePending) {
            const data = new FormData(event.currentTarget);
            submittedValues.current = JSON.stringify([...data.entries()]);
            startTransition(() => updateAction(data));
          }
        }}>
        <input name="productId" type="hidden" value={product.id} />
        <input name="discountExclusionPresent" type="hidden" value="1" />

        <div className="admin-form-grid">
          <label className="auth-field">
            <span>Назва</span>
            <span className="auth-input-wrap">
              <input
                defaultValue={product.name}
                maxLength={160}
                minLength={2}
                name="name"
                required
                type="text"
              />
            </span>
          </label>

          <label className="auth-field">
            <span>Slug</span>
            <span className="auth-input-wrap">
              <input
                autoCapitalize="none"
                defaultValue={product.slug}
                maxLength={180}
                name="slug"
                pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                required
                type="text"
              />
            </span>
          </label>

          <label className="auth-field admin-field-wide">
            <span>Категорія</span>
            <select
              defaultValue={product.categoryId}
              name="categoryId"
              required
            >
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>

          <label className="auth-field">
            <span>Ціна, ₴</span>
            <span className="auth-input-wrap">
              <input
                defaultValue={product.price}
                inputMode="decimal"
                min={0}
                name="price"
                required
                step="0.01"
                type="number"
              />
            </span>
          </label>

          <label className="auth-field">
            <span>Стара ціна, ₴</span>
            <span className="auth-input-wrap">
              <input
                defaultValue={product.originalPrice ?? ""}
                inputMode="decimal"
                min={0}
                name="originalPrice"
                step="0.01"
                type="number"
              />
            </span>
          </label>

          <label className="auth-field">
            <span>Вага</span>
            <span className="auth-input-wrap">
              <input
                defaultValue={product.weight ?? ""}
                maxLength={100}
                name="weight"
                type="text"
              />
            </span>
          </label>

          <label className="auth-field">
            <span>Порядок</span>
            <span className="auth-input-wrap">
              <input
                defaultValue={product.sortOrder}
                max={10000}
                min={0}
                name="sortOrder"
                required
                type="number"
              />
            </span>
          </label>

          <label className="auth-field">
            <span>Залишок, шт.</span>
            <span className="auth-input-wrap">
              <input
                defaultValue={product.stockQuantity ?? ""}
                inputMode="numeric"
                max={1000000}
                min={0}
                name="stockQuantity"
                placeholder="Без обліку"
                type="number"
              />
            </span>
          </label>

          <label className="auth-field admin-field-wide">
            <span>Опис</span>
            <textarea
              defaultValue={product.description}
              maxLength={10000}
              name="description"
              rows={5}
            />
          </label>

          <label className="auth-field admin-field-wide">
            <span>Склад</span>
            <textarea
              defaultValue={product.ingredients.join(", ")}
              maxLength={16000}
              name="ingredients"
              placeholder="Інгредієнти через кому або з нового рядка"
              rows={3}
            />
          </label>
        </div>

        <div className="admin-checks">
          <label>
            <input
              defaultChecked={product.isActive}
              name="isActive"
              type="checkbox"
            />
            Активний
          </label>
          <label>
            <input
              defaultChecked={product.inStock}
              name="inStock"
              type="checkbox"
            />
            В наявності
          </label>
          <label>
            <input
              defaultChecked={product.organic}
              name="organic"
              type="checkbox"
            />
            Organic
          </label>
          <label>
            <input
              defaultChecked={product.isPopular}
              name="isPopular"
              type="checkbox"
            />
            Популярний
          </label>
          <label>
            <input
              defaultChecked={product.excludeFromDiscounts}
              name="excludeFromDiscounts"
              type="checkbox"
            />
            Не застосовувати знижки
          </label>
        </div>

        <div
          aria-live="polite"
          className={`auth-message auth-message-${updateState.status}`}
          role={updateState.status === "error" ? "alert" : "status"}
        >
          {updateState.message}
        </div>

        {dirty && <p role="status">Є незбережені зміни.</p>}
        <button type="button" className="admin-submit-button"
          aria-expanded={Boolean(preview)}
          onClick={() => {
            if (preview) return setPreview(null);
            if (!formRef.current) return;
            setPreview(previewFrom(new FormData(formRef.current)));
          }}>
          {preview ? "Закрити попередній перегляд" : "Попередній перегляд картки"}
        </button>
        {preview && (
          <section className="admin-product-preview" aria-label="Попередній перегляд картки">
            <small>Попередній перегляд · Не опубліковано</small>
            {previewImage && <Image src={previewImage.url} alt={previewImage.altText}
              width={180} height={180} style={{ objectFit: "contain" }} />}
            <h3>{preview.name || "Без назви"}</h3>
            {preview.price && <strong>{preview.price} ₴</strong>}
            {preview.weight && <p>{preview.weight}</p>}
            {preview.description && <p>{preview.description}</p>}
          </section>
        )}
        <button
          className="admin-submit-button"
          disabled={updatePending || deletePending}
          type="submit"
        >
          {updatePending ? (
            <LoaderCircle aria-hidden className="auth-spinner" size={18} />
          ) : (
            <Save aria-hidden size={18} strokeWidth={1.8} />
          )}
          Зберегти
        </button>
      </form>

      <div className="admin-danger-zone">
        <div>
          <strong>Видалити товар</strong>
          <p>Товар і прив&apos;язані до нього фотографії буде видалено.</p>
        </div>
        <form
          action={deleteAction}
          onSubmit={(event) => {
            if (!window.confirm(`Видалити товар «${product.name}»?`)) {
              event.preventDefault();
            }
          }}
        >
          <input name="productId" type="hidden" value={product.id} />
          <button
            className="admin-danger-button"
            disabled={deletePending || updatePending}
            type="submit"
          >
            {deletePending ? (
              <LoaderCircle aria-hidden className="auth-spinner" size={18} />
            ) : (
              <Trash2 aria-hidden size={18} strokeWidth={1.8} />
            )}
            Видалити
          </button>
        </form>
      </div>

      <div
        aria-live="polite"
        className={`auth-message auth-message-${deleteState.status}`}
        role={deleteState.status === "error" ? "alert" : "status"}
      >
        {deleteState.message}
      </div>
    </div>
  );
}
