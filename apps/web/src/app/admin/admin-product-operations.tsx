"use client";

import { useActionState, useId, type ReactNode } from "react";

import { initialAdminActionState } from "./action-state";
import { bulkUpdateProducts, duplicateProductDraft, updateProductPrice } from "./actions";

export function AdminProductBulkForm({ children }: { children: ReactNode }) {
  const [state, action, pending] = useActionState(bulkUpdateProducts, initialAdminActionState);
  const id = useId();

  return (
    <>
      <form
        action={action}
        className="admin-inline-ops"
        id="admin-bulk-products"
        onSubmit={(event) => {
          const selection = new FormData(event.currentTarget).getAll("selectedProduct");
          if (selection.length === 0) {
            event.preventDefault();
            window.alert("Спочатку позначте товар у списку.");
          } else if (!window.confirm(`Застосувати дію до ${selection.length} вибраних товарів?`)) {
            event.preventDefault();
          }
        }}
      >
        <label htmlFor={id}>Групова дія</label>
        <select id={id} name="operation" required defaultValue="">
          <option value="" disabled>Оберіть дію</option>
          <option value="hide">Приховати з магазину</option>
          <option value="popular">Додати до популярних</option>
          <option value="not-popular">Прибрати з популярних</option>
        </select>
        <button className="admin-submit-button" type="submit" disabled={pending}>Застосувати</button>
        <p role={state.status === "error" ? "alert" : "status"} aria-live="polite">{state.message}</p>
      </form>
      {children}
    </>
  );
}

export function QuickPriceForm({ expectedPrice, productId, productName }: {
  expectedPrice: number;
  productId: string;
  productName: string;
}) {
  const [state, action, pending] = useActionState(updateProductPrice, initialAdminActionState);
  return (
    <form action={action} className="admin-stock-form">
      <input name="productId" type="hidden" value={productId} />
      <input name="expectedPrice" type="hidden" value={expectedPrice} />
      <input
        aria-label={`Ціна товару ${productName}`}
        defaultValue={expectedPrice}
        key={expectedPrice}
        inputMode="decimal"
        min={0}
        max={9999999999.99}
        name="price"
        required
        step="0.01"
        type="number"
      />
      <button
        disabled={pending}
        type="submit"
        aria-label={`Зберегти ціну товару ${productName}`}
        title={`Зберегти ціну товару ${productName}`}
      >₴</button>
      <span className={`admin-stock-message is-${state.status}`}
        role={state.status === "error" ? "alert" : "status"}>{state.message}</span>
    </form>
  );
}

export function DuplicateProductForm({ productId }: { productId: string }) {
  const [state, action, pending] = useActionState(duplicateProductDraft, initialAdminActionState);
  return (
    <form action={action} className="admin-inline-ops" aria-label="Дублювання товару"
      onSubmit={(event) => {
        if (document.querySelector("form[data-unsaved]") &&
          !window.confirm("Копія використовує останні збережені дані. Незбережені зміни залишаться поза копією. Продовжити?")) {
          event.preventDefault();
        }
      }}>
      <input name="productId" type="hidden" value={productId} />
      <button className="admin-submit-button" type="submit" disabled={pending}>Створити копію-чернетку</button>
      <small>Без фотографій та залишків. Копія не буде видимою в магазині.</small>
      <span role={state.status === "error" ? "alert" : "status"}>{state.message}</span>
    </form>
  );
}
