"use client";
import { useRef, useState } from "react";
import { createClient } from "../../../lib/supabase/client";
import { recipePhotoKey } from "./recipe-input";
import styles from "./recipe-editor.module.css";

const mediaTypes = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const fileLimit = 10 * 1024 * 1024;

export function RecipeCoverEditor({ apiUrl, objectKey, onChange, onBusy, disabled, title }: {
  apiUrl: string; objectKey: string; onChange: (key: string) => void; onBusy: (busy: boolean) => void;
  disabled: boolean; title: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const preview = objectKey && recipePhotoKey.test(objectKey)
    ? `${apiUrl}/media/${objectKey.split("/").map(encodeURIComponent).join("/")}` : "";

  async function upload(file: File | undefined) {
    setError(false);
    if (!file || !mediaTypes.includes(file.type) || file.size === 0 || file.size > fileLimit) {
      setError(true);
      setMessage("Оберіть дійсне зображення JPEG, PNG, WebP або AVIF, не більше 10 МБ.");
      return;
    }
    setBusy(true);
    onBusy(true);
    setMessage("Завантажуємо фото…");
    try {
      const { data, error: authError } = await createClient().auth.getSession();
      if (authError || !data.session?.access_token) throw new Error("Сесія завершилась. Увійдіть знову.");
      const response = await fetch(`${apiUrl}/admin/media`, {
        method: "POST", body: file,
        headers: { Authorization: `Bearer ${data.session.access_token}`, "Content-Type": file.type, "X-Media-Scope": "categories" },
        signal: AbortSignal.timeout(30000),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok || !body || typeof body !== "object" || !("key" in body) || typeof body.key !== "string" || !recipePhotoKey.test(body.key)) {
        throw new Error("Фото не завантажилося. Спробуйте інший файл чи повторіть спробу.");
      }
      onChange(body.key);
      setMessage("Фото завантажено. Збережіть матеріал, щоб прикріпити його.");
    } catch (cause) {
      setError(true);
      setMessage(cause instanceof Error && cause.message.startsWith("Сесія завершилась") ? cause.message : "Фото не завантажилося. Спробуйте інший файл чи повторіть спробу.");
    } finally {
      if (input.current) input.current.value = "";
      setBusy(false);
      onBusy(false);
    }
  }

  return <fieldset className={styles.panel} disabled={disabled || busy}>
    <legend>Фото страви або коктейлю</legend>
    <input type="hidden" name="photoObjectKey" value={objectKey} />
    {preview ? <div className={styles.photo}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={preview} width={480} height={320} alt={title ? `Фото: ${title}` : "Фото для рецепта"} />
      <button type="button" onClick={() => { onChange(""); setError(false); setMessage("Фото прибрано. Збережіть матеріал, щоб підтвердити."); }}>Прибрати фото</button>
    </div> : null}
    <label>Завантажити фото
      <input ref={input} type="file" accept={mediaTypes.join(",")} onChange={(event) => { void upload(event.currentTarget.files?.[0]); }} />
    </label>
    <p>JPEG, PNG, WebP чи AVIF до 10 МБ.</p>
    {message ? <p role={error ? "alert" : "status"}>{message}</p> : null}
  </fieldset>;
}
