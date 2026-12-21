"use client";

import { Copy } from "lucide-react";
import { useState } from "react";
import styles from "../operations.module.css";

export function CopyOrderValue({ label, value }: { label: string; value: string }) {
  const [message, setMessage] = useState("");
  return <>
    <button className={styles.copyButton} aria-label={`Копіювати ${label}`} type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setMessage("Скопійовано.");
        } catch {
          setMessage("Не вдалося скопіювати. Виділіть текст і скопіюйте вручну.");
        }
      }}>
      <Copy aria-hidden size={15} /> Копіювати
    </button>
    {message ? <span className={styles.copyFeedback} role="status">{message}</span> : null}
  </>;
}
