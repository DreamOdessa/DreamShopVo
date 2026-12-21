"use client";

import { ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import { createClient } from "../../lib/supabase/client";

import styles from "./catalog-editor.module.css";
import type { MediaActionResult } from "./media-actions";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const SUPPORTED_IMAGE_TYPES = new Set([
  "image/avif",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export type UploadedImageInput = {
  altText: string;
  mimeType: string;
  objectKey: string;
  sizeBytes: number;
};

type MediaSlotEditorProps = {
  apiUrl: string;
  currentImage: {
    altText: string;
    url: string;
  } | null;
  entityName: string;
  label: string;
  onRegister: (image: UploadedImageInput) => Promise<MediaActionResult>;
  onRemove: () => Promise<MediaActionResult>;
  scope: "categories" | "products";
  compact?: boolean;
};

type MessageState = {
  message: string;
  status: "error" | "idle" | "success";
};

async function accessToken() {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getSession();

  if (error || !data.session?.access_token) {
    throw new Error("Сесія завершилася. Увійдіть повторно.");
  }

  return data.session.access_token;
}

function mediaDeleteUrl(apiUrl: string, key: string) {
  const encodedKey = key.split("/").map(encodeURIComponent).join("/");

  return `${apiUrl}/admin/media/${encodedKey}`;
}

async function deleteStoredMedia(
  apiUrl: string,
  key: string,
  token: string,
) {
  const response = await fetch(mediaDeleteUrl(apiUrl, key), {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    method: "DELETE",
  });

  return response.ok || response.status === 404;
}

function uploadMediaFile(apiUrl: string, file: File, token: string, scope: string, onProgress: (value: number) => void) {
  return new Promise<string>((resolve, reject) => {
    const request = new XMLHttpRequest();
    const fallback = "Не вдалося завантажити зображення.";
    request.open("POST", `${apiUrl}/admin/media`);
    request.timeout = 90_000;
    request.responseType = "json";
    request.setRequestHeader("Authorization", `Bearer ${token}`);
    request.setRequestHeader("Content-Type", file.type);
    request.setRequestHeader("X-Media-Scope", scope);
    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(99, Math.round(event.loaded / event.total * 100)));
      }
    });
    request.onload = () => {
      const body = request.response as { key?: string; message?: string } | null;
      if (request.status >= 200 && request.status < 300 && body?.key) {
        resolve(body.key);
      } else {
        reject(new Error(body?.message ?? fallback));
      }
    };
    request.onerror = request.ontimeout = request.onabort = () => reject(new Error(fallback));
    request.send(file);
  });
}

export function MediaSlotEditor({
  apiUrl,
  currentImage,
  entityName,
  label,
  onRegister,
  onRemove,
  scope,
  compact = false,
}: MediaSlotEditorProps) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<MessageState>({
    message: "",
    status: "idle",
  });

  function uploadImage(formData: FormData) {
    const file = formData.get("image");
    const altTextValue = formData.get("altText");
    const altText =
      typeof altTextValue === "string" ? altTextValue.trim() : entityName;

    if (!(file instanceof File) || file.size === 0) {
      setState({ message: "Оберіть файл зображення.", status: "error" });
      return;
    }

    if (!SUPPORTED_IMAGE_TYPES.has(file.type)) {
      setState({
        message: "Підтримуються JPEG, PNG, WebP та AVIF.",
        status: "error",
      });
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setState({
        message: "Розмір зображення не повинен перевищувати 10 МБ.",
        status: "error",
      });
      return;
    }

    setUploadProgress(0);
    startTransition(async () => {
      let token: string | null = null;
      let uploadedKey: string | null = null;
      let registered = false;

      try {
        token = await accessToken();
        uploadedKey = await uploadMediaFile(apiUrl, file, token, scope, setUploadProgress);

        const result = await onRegister({
          altText: altText || entityName,
          mimeType: file.type,
          objectKey: uploadedKey,
          sizeBytes: file.size,
        });

        if (result.status === "error") {
          throw new Error(result.message);
        }

        registered = true;
        let message = result.message;

        if (
          result.oldKey &&
          !(await deleteStoredMedia(apiUrl, result.oldKey, token))
        ) {
          message += " Старий файл потребує повторного очищення.";
        }

        setState({ message, status: "success" });

        if (fileInput.current) {
          fileInput.current.value = "";
        }
        setFileName("");

        router.refresh();
      } catch (error) {
        if (token && uploadedKey && !registered) {
          await deleteStoredMedia(apiUrl, uploadedKey, token).catch(() => false);
        }

        setState({
          message:
            error instanceof Error
              ? error.message
              : "Не вдалося завантажити зображення.",
          status: "error",
        });
      } finally {
        setUploadProgress(null);
      }
    });
  }

  function deleteImage() {
    if (!window.confirm(`Видалити «${label.toLowerCase()}»?`)) {
      return;
    }

    startTransition(async () => {
      try {
        const token = await accessToken();
        const result = await onRemove();

        if (result.status === "error" || !result.key) {
          throw new Error(result.message);
        }

        const removedFromStorage = await deleteStoredMedia(
          apiUrl,
          result.key,
          token,
        );

        setState({
          message: removedFromStorage
            ? result.message
            : `${result.message} Файл у сховищі потребує повторного очищення.`,
          status: "success",
        });
        router.refresh();
      } catch (error) {
        setState({
          message:
            error instanceof Error
              ? error.message
              : "Не вдалося видалити зображення.",
          status: "error",
        });
      }
    });
  }

  return (
    <article className={`admin-media-slot ${styles.mediaSlot}${compact ? ` ${styles.mediaSlotCompact}` : ""}`}>
      <h3>{label}</h3>

      <div className="admin-media-preview">
        {currentImage ? (
          <Image
            alt={currentImage.altText || entityName}
            fill
            sizes="(max-width: 640px) 100vw, 360px"
            src={currentImage.url}
          />
        ) : (
          <div className="admin-media-empty">
            <ImagePlus aria-hidden size={30} strokeWidth={1.5} />
            <span>Фото ще не додано</span>
          </div>
        )}
      </div>

      <details className={styles.mediaControls}>
        <summary>{currentImage ? "Замінити або видалити" : "Додати зображення"}</summary>
        <form className="admin-form" onSubmit={(event) => {
          event.preventDefault();
          if (!pending) uploadImage(new FormData(event.currentTarget));
        }}>
        <div className="auth-field">
          <span>Файл</span>
          <label className="admin-file-picker">
            <ImagePlus aria-hidden size={17} strokeWidth={1.8} />
            <span>{fileName || "Обрати зображення"}</span>
            <input
              accept="image/jpeg,image/png,image/webp,image/avif"
              name="image"
              onChange={(event) => setFileName(event.target.files?.[0]?.name ?? "")}
              ref={fileInput}
              required
              type="file"
            />
          </label>
        </div>

        <label className="auth-field">
          <span>Опис фото (alt)</span>
          <span className="auth-input-wrap">
            <input
              defaultValue={currentImage?.altText || entityName}
              maxLength={300}
              name="altText"
              type="text"
            />
          </span>
        </label>

        <div className="admin-media-actions">
          <button
            className="admin-submit-button"
            disabled={pending}
            type="submit"
          >
            {pending ? (
              <LoaderCircle aria-hidden className="auth-spinner" size={18} />
            ) : (
              <ImagePlus aria-hidden size={18} strokeWidth={1.8} />
            )}
            {currentImage ? "Замінити" : "Завантажити"}
          </button>

          {currentImage ? (
            <button
              className="admin-danger-button admin-media-delete"
              disabled={pending}
              onClick={deleteImage}
              title={`Видалити ${label.toLowerCase()}`}
              type="button"
            >
              <Trash2 aria-hidden size={18} strokeWidth={1.8} />
              <span>Видалити</span>
            </button>
          ) : null}
        </div>

        <div className={styles.progressSlot}>
          <progress
            aria-label={`Завантаження: ${label}`}
            max={100}
            value={uploadProgress ?? 0}
            style={{ visibility: uploadProgress === null ? "hidden" : "visible" }}
          />
        </div>
        <div
          aria-live="polite"
          className={`auth-message auth-message-${state.status}`}
          role={state.status === "error" ? "alert" : "status"}
        >
          {state.message}
        </div>
        </form>
      </details>
    </article>
  );
}
