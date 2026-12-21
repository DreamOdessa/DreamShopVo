"use client";

import { useActionState } from "react";

import { saveShowcaseCategory, type AppearanceState } from "./actions";
import styles from "./appearance.module.css";

const initialState: AppearanceState = { message: "", status: "idle" };

export function ShowcaseForm({ category }: {
  category: { id: string; name: string; sort_order: number };
}) {
  const [state, action, pending] = useActionState(saveShowcaseCategory, initialState);
  return (
    <form action={action} className={styles.form} aria-label={`Каталог: ${category.name}`}>
      <input name="categoryId" type="hidden" value={category.id} />
      <label>
        Порядок
        <input name="sortOrder" type="number" min="0" max="999999" required defaultValue={category.sort_order} />
      </label>
      <button type="submit" className={styles.save} disabled={pending}>
        {pending ? "Зберігаємо…" : "Зберегти"}
      </button>
      {state.status !== "idle" && <p role={state.status === "error" ? "alert" : "status"}>{state.message}</p>}
    </form>
  );
}
