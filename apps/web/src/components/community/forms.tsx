"use client";

import { useActionState } from "react";
import { changeRestockSubscription, removeOwnReview, submitReview, type CommunityResult } from "./actions";

type Product = { productId: string; productSlug: string };
const initial: CommunityResult = { status: "idle", message: "" };
const names = ["1 з 5", "2 з 5", "3 з 5", "4 з 5", "5 з 5"];

function ProductFields({ product }: { product: Product }) {
  return <><input type="hidden" name="productId" value={product.productId} /><input type="hidden" name="productSlug" value={product.productSlug} /></>;
}

function Message({ state }: { state: CommunityResult }) {
  return state.message ? <p role={state.status === "error" ? "alert" : "status"}>{state.message}</p> : null;
}

export function ReviewForm({ product, photos }: { product: Product; photos: boolean }) {
  const [state, action, pending] = useActionState(submitReview, initial);
  return <form action={action} aria-label="Написати відгук">
    <ProductFields product={product} />
    <label>Оцінка
      <select required name="rating" defaultValue="">
        <option value="" disabled>Оберіть оцінку</option>
        {names.map((label, i) => <option key={label} value={i + 1}>{label}</option>)}
      </select>
    </label>
    <label>Відгук
      <textarea required name="body" rows={4} minLength={10} maxLength={1200} />
    </label>
    <label><input type="checkbox" name="consent" required /> Погоджуюся на публікацію тексту після модерації.</label>
    {photos ? <>
      <label>Фото товару (необов’язково, до 3 МБ)
        <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
      </label>
      <label><input type="checkbox" name="photoConsent" /> Дозволяю опублікувати моє фото. На ньому немає людей та приватних даних.</label>
    </> : null}
    <button type="submit" className="store-primary-action" disabled={pending}>Надіслати на модерацію</button>
    <Message state={state} />
  </form>;
}

export function WithdrawReview({ product, hasPhoto }: { product: Product; hasPhoto: boolean }) {
  const [state, action, pending] = useActionState(removeOwnReview, initial);
  return <form action={action} aria-label="Видалити свій відгук">
    <ProductFields product={product} />
    <label><input type="checkbox" name="confirm" required /> {hasPhoto ? "Підтверджую видалення відгуку та фото." : "Підтверджую видалення відгуку."}</label>
    <button type="submit" className="store-primary-action" disabled={pending}>Видалити відгук</button>
    <Message state={state} />
  </form>;
}

export function RestockForm({ product, subscribed }: { product: Product; subscribed: boolean }) {
  const [state, action, pending] = useActionState(changeRestockSubscription, initial);
  return <form action={action} aria-label="Нагадування про наявність">
    <ProductFields product={product} />
    <input type="hidden" name="change" value={subscribed ? "unsubscribe" : "subscribe"} />
    <button type="submit" className="store-primary-action" disabled={pending}>
      {subscribed ? "Скасувати нагадування" : "Сповістити про наявність"}
    </button>
    <Message state={state} />
  </form>;
}
