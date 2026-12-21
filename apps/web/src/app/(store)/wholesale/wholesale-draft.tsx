"use client";

import { useState, type FormEvent } from "react";

import styles from "../../../components/storefront/editorial.module.css";

export function WholesaleDraft() {
  const [draft, setDraft] = useState("");
  const [feedback, setFeedback] = useState("");

  function prepareDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const getText = (name: string) => String(data.get(name) ?? "").trim();
    const products = getText("products");
    if (!products) {
      setFeedback("Вкажіть, які товари й обсяги вас цікавлять.");
      return;
    }
    setDraft([
      "Вітаю! Цікавить оптова співпраця з DreamShop.",
      `Формат: ${getText("business")}`,
      ...(getText("city") ? [`Місто: ${getText("city")}`] : []),
      "Потрібні товари та обсяги:",
      products,
      "Підкажіть, будь ласка, наявність, ціни та можливі умови доставки.",
    ].join("\n"));
    setFeedback("Чернетка готова.");
  }

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(draft);
      setFeedback("Чернетку скопійовано.");
    } catch {
      setFeedback("Автокопіювання недоступне. Виділіть і скопіюйте текст вручну.");
    }
  }

  return (
    <div className={styles.draftPanel}>
      <form className={styles.draftForm} onSubmit={prepareDraft} aria-label="Підготувати оптовий запит">
        <label>
          Формат бізнесу
          <select name="business" defaultValue="Бар">
            <option>Бар</option>
            <option>Ресторан або кав’ярня</option>
            <option>Оптовий покупець</option>
            <option>Інше</option>
          </select>
        </label>
        <label>
          Місто (необов’язково)
          <input name="city" maxLength={80} />
        </label>
        <label>
          Товари та обсяги
          <textarea name="products" rows={4} maxLength={1000} required placeholder="Наприклад: фруктові чипси — 10 паковань" />
        </label>
        <button className="store-primary-action" type="submit">Підготувати текст</button>
      </form>
      {draft && (
        <div className={styles.draftForm}>
          <label>
            Текст запиту
            <textarea readOnly rows={7} value={draft} />
          </label>
          <button className={styles.copy} type="button" onClick={copyDraft}>Копіювати текст</button>
        </div>
      )}
      <p className={styles.feedback} role="status">{feedback}</p>
    </div>
  );
}
