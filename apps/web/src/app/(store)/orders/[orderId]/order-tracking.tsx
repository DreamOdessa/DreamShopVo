"use client";

import { useState } from "react";

import styles from "./order-tracking.module.css";

export function OrderTracking({ number }: { number: string }) {
  const [message, setMessage] = useState("");
  return (
    <div>
      <dt>ТТН Нової пошти</dt>
      <dd className={styles.tracking}>
        <span>{number}</span>
        <div className={styles.actions}>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(number);
                setMessage("Номер скопійовано.");
              } catch {
                setMessage("Номер можна виділити й скопіювати вручну.");
              }
            }}
          >
            Копіювати номер
          </button>
          <a href="https://tracking.novaposhta.ua/#/uk/" rel="noreferrer">
            Відстежити в Новій пошті
          </a>
        </div>
        <span role="status">{message}</span>
      </dd>
    </div>
  );
}
