"use client";

import { LoaderCircle, Save } from "lucide-react";
import { useActionState, useState } from "react";

import {
  initialAdminActionState,
  type AdminActionState,
} from "../action-state";
import styles from "../operations.module.css";
import { updateCustomerDiscount } from "./actions";

type CustomerDiscountFormProps = {
  customerId: string;
  discountPercent: number;
};

export function CustomerDiscountForm({
  customerId,
  discountPercent,
}: CustomerDiscountFormProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [state, formAction, pending] = useActionState<
    AdminActionState & { savedDiscount?: number }, FormData
  >(async (previous, submitted) => {
    const result = await updateCustomerDiscount(previous, submitted);
    if (result.status !== "success") return { ...result, savedDiscount: previous.savedDiscount };
    setDraft(null);
    return { ...result, savedDiscount: Number(submitted.get("discount")) };
  }, initialAdminActionState);

  const savedDiscount = state.savedDiscount ?? discountPercent;
  const value = draft ?? String(savedDiscount);
  const changed = value !== "" && Number(value) !== savedDiscount;

  return (
    <form action={formAction} className={`admin-customer-discount-form ${styles.discountForm}`}>
      <input name="customerId" type="hidden" value={customerId} />
      <p className={styles.discountOriginal}>Збережено: {new Intl.NumberFormat("uk-UA").format(savedDiscount)}%</p>
      <label>
        <span className="sr-only">Персональна знижка у відсотках</span>
        <input
          aria-label="Персональна знижка у відсотках"
          value={value}
          onChange={(event) => setDraft(event.target.value)}
          inputMode="decimal"
          max="100"
          min="0"
          name="discount"
          required
          step="0.01"
          type="number"
        />
        <span aria-hidden>%</span>
      </label>
      <button disabled={pending || !changed} title="Зберегти знижку" type="submit">
        {pending ? (
          <LoaderCircle aria-hidden className="auth-spinner" size={16} />
        ) : (
          <Save aria-hidden size={16} strokeWidth={1.8} />
        )}
        <span className="sr-only">Зберегти знижку</span>
      </button>
      <p
        aria-live="polite"
        className={`admin-message admin-message-${state.status}`}
        role={state.status === "error" ? "alert" : "status"}
      >
        {state.status !== "success" || !changed ? state.message : null}
      </p>
    </form>
  );
}
