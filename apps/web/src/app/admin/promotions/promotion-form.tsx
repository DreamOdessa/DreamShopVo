"use client";

import { useActionState, useState } from "react";

import { type PromotionResult, savePromotion, setPromotionEnabled } from "./actions";

const initial: PromotionResult = { status: "idle", message: "" };

export function PromotionForm({ bundlesEnabled, products }: { bundlesEnabled: boolean; products: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(savePromotion, initial);
  const [kind, setKind] = useState("code");
  const [term, setTerm] = useState("temporary");

  return (
    <form action={action} className="admin-form">
      {bundlesEnabled ? <label>Тип акції
        <select name="kind" value={kind} onChange={(event) => setKind(event.target.value)}>
          <option value="code">Промокод</option>
          <option value="bundle">Разом дешевше</option>
        </select>
      </label> : <input type="hidden" name="kind" value="code" />}
      <label>Назва або опис знижки<input name="label" maxLength={100} required /></label>
      <label>Знижка, %<input name="percent" type="number" min={1} max={100} required /></label>
      <label>Перший день дії (UTC, необов’язково)<input name="start" type="date" /></label>
      {kind === "code" ? (
        <>
          <label>Строк дії
            <select name="term" value={term} onChange={(event) => setTerm(event.target.value)}>
              <option value="temporary">Тимчасовий</option>
              <option value="permanent">Безстроковий</option>
            </select>
          </label>
          {term === "temporary" ? (
            <label>Останній день дії (UTC, включно)<input name="end" type="date" required /></label>
          ) : <p>Діє, доки адміністратор не вимкне код.</p>}
          <label>Промокод<input name="code" minLength={6} maxLength={32} autoCapitalize="characters" required /></label>
        </>
      ) : (
        <>
          <label>Останній день дії (UTC, необов’язково)<input name="end" type="date" /></label>
          <p>Оберіть від двох до шести різних товарів, по одній одиниці кожного в наборі.</p>
          {Array.from({ length: 6 }, (_, index) => (
            <label key={index}>Товар {index + 1}
              <select name={`product${index}`} required={index < 2}>
                <option value="">Не вибрано</option>
                {products.map((product) => <option value={product.id} key={product.id}>{product.name}</option>)}
              </select>
            </label>
          ))}
        </>
      )}
      <button type="submit" className="admin-submit-button" disabled={pending}>Зберегти чернетку</button>
      <p role={state.status === "error" ? "alert" : "status"}>{state.message}</p>
    </form>
  );
}

export function PromotionToggle({ id, enabled }: { id: string; enabled: boolean }) {
  const [state, action, pending] = useActionState(setPromotionEnabled, initial);
  return (
    <form action={action}>
      <input name="id" type="hidden" value={id} />
      <input name="enabled" type="hidden" value={String(!enabled)} />
      <button type="submit" className="admin-submit-button" disabled={pending}>{enabled ? "Вимкнути" : "Увімкнути"}</button>
      <p role={state.status === "error" ? "alert" : "status"}>{state.message}</p>
    </form>
  );
}
