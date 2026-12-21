"use client";

import { LoaderCircle, Save, Trash2 } from "lucide-react";
import Image from "next/image";
import { useActionState, useState } from "react";

import styles from "./catalog-editor.module.css";

import {
  initialAdminActionState,
  type AdminActionState,
} from "./action-state";
import { deleteCategory, updateCategory } from "./actions";

type CategoryEditFormProps = {
  previewImage?: { url: string; altText: string };
  category: {
    description: string;
    id: string;
    isActive: boolean;
    name: string;
    showInShowcase: boolean;
    slug: string;
    sortOrder: number;
  };
};

export function CategoryEditForm({ category, previewImage }: CategoryEditFormProps) {
  const [updateState, updateAction, updatePending] = useActionState<
    AdminActionState,
    FormData
  >(updateCategory, initialAdminActionState);
  const [deleteState, deleteAction, deletePending] = useActionState<
    AdminActionState,
    FormData
  >(deleteCategory, initialAdminActionState);

  const [preview, setPreview] = useState(category);
  const [previewOpen, setPreviewOpen] = useState(false);
  return (
    <div className="admin-edit-stack">
      <form action={updateAction} className="admin-form" onChange={(event) => {
        const form = new FormData(event.currentTarget);
        setPreview({
          ...category,
          name: String(form.get("name") ?? ""),
          slug: String(form.get("slug") ?? ""),
          description: String(form.get("description") ?? ""),
          isActive: form.get("isActive") === "on",
          showInShowcase: form.get("showInShowcase") === "on",
        });
      }}>
        <input name="categoryId" type="hidden" value={category.id} />

        <div className="admin-form-grid">
          <label className={`auth-field admin-field-wide ${styles.fieldName}`}>
            <span>Назва</span>
            <span className="auth-input-wrap">
              <input
                defaultValue={category.name}
                maxLength={100}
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
                defaultValue={category.slug}
                maxLength={120}
                name="slug"
                aria-label="Slug"
                aria-describedby="category-slug-address"
                pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                required
                type="text"
              />
            </span>
            <small className={styles.fieldHelp} id="category-slug-address">
              Посилання: /catalog/{preview.slug ? encodeURIComponent(preview.slug.trim().toLowerCase()) : "…"}
            </small>
          </label>

          <label className="auth-field admin-field-wide">
            <span>Опис</span>
            <textarea
              defaultValue={category.description}
              maxLength={2000}
              name="description"
              rows={4}
            />
          </label>

          <label className="auth-field">
            <span>Порядок</span>
            <span className="auth-input-wrap">
              <input
                defaultValue={category.sortOrder}
                max={10000}
                min={0}
                name="sortOrder"
                required
                type="number"
              />
            </span>
          </label>
        </div>

        <fieldset className={styles.settings}>
          <legend>Видимість категорії</legend>
          <label>
            <input
              defaultChecked={category.isActive}
              name="isActive"
              aria-label="Активна"
              aria-describedby="category-active-note"
              type="checkbox"
            />
            <span>Активна</span>
            <small className={styles.fieldHelp} id="category-active-note">Відкриває доступ до категорії у магазині.</small>
          </label>
          <label>
            <input
              defaultChecked={category.showInShowcase}
              name="showInShowcase"
              aria-label="На головній"
              aria-describedby="category-showcase-note"
              type="checkbox"
            />
            <span>На головній</span>
            <small className={styles.fieldHelp} id="category-showcase-note">Додає активну категорію до добірки на головній. Не публікує приховану категорію.</small>
          </label>
        </fieldset>

        <button type="button" className="admin-submit-button" aria-expanded={previewOpen}
          aria-controls="category-showcase-preview" onClick={() => setPreviewOpen(!previewOpen)}>
          {previewOpen ? "Закрити попередній перегляд" : "Попередній перегляд вітрини"}
        </button>
        <section id="category-showcase-preview" className={styles.categoryPreview}
          aria-label="Попередній перегляд вітрини" hidden={!previewOpen}>
          <small>Попередній перегляд · Не опубліковано</small>
          {previewImage && <Image src={previewImage.url} alt={previewImage.altText || preview.name}
            width={172} height={172} />}
          <h3>{preview.name || "Категорія без назви"}</h3>
          {preview.description && <p>{preview.description}</p>}
          <p>{!preview.isActive ? "Приховано в магазині" :
            preview.showInShowcase ? "Видимо в каталозі та на головній" : "Видимо в каталозі"}</p>
        </section>

        <div
          aria-live="polite"
          className={`auth-message auth-message-${updateState.status}`}
          role={updateState.status === "error" ? "alert" : "status"}
        >
          {updateState.message}
        </div>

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
          <strong>Видалити категорію</strong>
          <p>Категорію з прив&apos;язаними товарами видалити неможливо.</p>
        </div>
        <form
          action={deleteAction}
          onSubmit={(event) => {
            if (!window.confirm(`Видалити категорію «${category.name}»?`)) {
              event.preventDefault();
            }
          }}
        >
          <input name="categoryId" type="hidden" value={category.id} />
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
