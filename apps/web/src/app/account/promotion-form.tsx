"use client";

import { useActionState } from "react";

import { claimPromoCode, type ClaimPromoState } from "./promotion-actions";

const initialState: ClaimPromoState = { status: "idle", message: "" };

export function AccountPromotionForm() {
  const [state, action, pending] = useActionState(claimPromoCode, initialState);

  return (
    <form action={action} className="profile-card profile-form">
      <label className="auth-field">
        <span>Промокод</span>
        <span className="auth-input-wrap">
          <input autoCapitalize="characters" autoComplete="off" maxLength={32}
            minLength={6} name="promoCode" required spellCheck={false} type="text" />
        </span>
      </label>
      <button className="profile-save-button" disabled={pending} type="submit">
        {pending ? "Перевіряємо…" : "Активувати промокод"}
      </button>
      {state.message ? (
        <p className={`auth-message auth-message-${state.status}`}
          role={state.status === "error" ? "alert" : "status"}>{state.message}</p>
      ) : null}
    </form>
  );
}
