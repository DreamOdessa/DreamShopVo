"use client";

import { useActionState } from "react";
import { productFactKeys, productFactLabels, type ProductFacts } from "../../../../../lib/product-facts-model";
import type { AppearanceState } from "../../actions";
import { saveProductFacts } from "./actions";
import styles from "../../appearance.module.css";

const initial: AppearanceState = { status: "idle", message: "" };
export function FactsForm({ facts, productId, published }: { facts: ProductFacts; productId: string; published: boolean }) {
  const [state, action, pending] = useActionState(saveProductFacts, initial);
  return <form className={styles.homeForm} action={action}>
    <input type="hidden" name="productId" value={productId} />
    <p>Вказуйте лише дані з підтвердженої етикетки чи технічної документації. Незаповнене поле не буде показане покупцям.</p>
    {productFactKeys.map((key) => <label key={key}>{productFactLabels[key]}
      <textarea defaultValue={facts[key]} name={key} maxLength={1500} rows={3} />
    </label>)}
    <label><input defaultChecked={published} type="checkbox" name="publish" /> Підтверджую достовірність і публікую ці дані</label>
    <button type="submit" disabled={pending} className="store-primary-action">{pending ? "Зберігаємо…" : "Зберегти дані"}</button>
    {state.message ? <p role={state.status === "error" ? "alert" : "status"}>{state.message}</p> : null}
  </form>;
}
