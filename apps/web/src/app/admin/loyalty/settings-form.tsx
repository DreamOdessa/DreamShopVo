"use client";

import { useActionState, useState } from "react";

import { MAX_LOYALTY_TIERS, type LoyaltyTier } from "../../../lib/loyalty";
import { saveLoyaltySettings, type LoyaltyFormState } from "./actions";
import styles from "./loyalty.module.css";

const initialState: LoyaltyFormState = { status: "idle", message: "" };
type TierInput = { name: string; orders: string; benefit: string };
const emptyTier: TierInput = { name: "", orders: "", benefit: "" };

export function LoyaltySettingsForm({ enabled, tiers }: { enabled: boolean; tiers: LoyaltyTier[] }) {
  const [state, action, pending] = useActionState(saveLoyaltySettings, initialState);
  const [on, setOn] = useState(enabled);
  const [rows, setRows] = useState<TierInput[]>(() => tiers.map((tier) => ({ ...tier, orders: String(tier.orders) })));
  function update(index: number, key: keyof TierInput, value: string) {
    setRows((previous) => previous.map((row, i) => i === index ? { ...row, [key]: value } : row));
  }
  return (
    <form action={action} className={styles.form}>
      <label className={styles.checkbox}>
        <input name="enabled" type="checkbox" checked={on} onChange={(event) => setOn(event.target.checked)} />
        Показувати програму покупцям
      </label>
      {rows.map((row, i) => (
        <fieldset className={styles.tier} key={i}>
          <legend>Рівень {i + 1}</legend>
          <label>Назва
            <input name={`name-${i}`} value={row.name} onChange={(event) => update(i, "name", event.target.value)} maxLength={60} required />
          </label>
          <label>Мінімум доставлених замовлень
            <input name={`orders-${i}`} type="number" value={row.orders} onChange={(event) => update(i, "orders", event.target.value)} min={0} max={999999} step={1} required />
          </label>
          <label>Переваги й умови
            <textarea name={`benefit-${i}`} value={row.benefit} onChange={(event) => update(i, "benefit", event.target.value)} maxLength={400} rows={3} required />
          </label>
          <button className="admin-row-button" type="button" onClick={() => setRows((previous) => previous.filter((_, index) => index !== i))}>Прибрати рівень {i + 1}</button>
        </fieldset>
      ))}
      <div className={styles.actions}>
        {rows.length < MAX_LOYALTY_TIERS && <button className="admin-row-button" type="button" onClick={() => setRows((previous) => [...previous, emptyTier])}>Додати рівень</button>}
        <button className="admin-submit-button" type="submit" disabled={pending}>{pending ? "Зберігаємо…" : "Зберегти програму"}</button>
      </div>
      {state.message && <p role={state.status === "error" ? "alert" : "status"}>{state.message}</p>}
    </form>
  );
}
