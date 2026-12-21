"use client";

import { LoaderCircle, PackageOpen, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";

import { createOrder, quoteCheckoutOrder } from "../../app/(store)/checkout/actions";
import { initialCheckoutState } from "../../app/(store)/checkout/checkout-state";
import { cartTotals } from "../../lib/cart";
import { normalizePromoCode, type StoreOrderQuote } from "../../lib/store-promotions";
import { useCart } from "./cart-provider";
import { NovaPoshtaFields } from "./nova-poshta-fields";
import { useCartInventorySync } from "./use-cart-inventory-sync";

type CheckoutFormProps = {
  apiUrl: string;
  discountPercent: number;
  promotionsEnabled: boolean;
  manualPromoInput: boolean;
  initialAddress: {
    city: string;
    deliveryDetails: string;
    deliveryMethod: "address" | "post_office" | "schedule" | "taxi";
    establishmentName: string;
    isPrivatePerson: boolean;
  } | null;
  initialProfile: {
    firstName: string;
    lastName: string;
    phone: string;
  };
};

const priceFormatter = new Intl.NumberFormat("uk-UA", {
  currency: "UAH",
  maximumFractionDigits: 2,
  style: "currency",
});

export function CheckoutForm({
  apiUrl,
  discountPercent,
  promotionsEnabled,
  manualPromoInput,
  initialAddress,
  initialProfile,
}: CheckoutFormProps) {
  const { clear, hydrated, items } = useCart();
  const inventory = useCartInventorySync();
  const [state, formAction, pending] = useActionState(
    createOrder,
    initialCheckoutState,
  );
  const [checkoutToken, setCheckoutToken] = useState("");
  const [promoDraft, setPromoDraft] = useState("");
  const [appliedPromoCode, setAppliedPromoCode] = useState("");
  const [quoteRefresh, setQuoteRefresh] = useState(0);
  const [quoteResult, setQuoteResult] = useState<{ key: string; quote?: StoreOrderQuote; message?: string } | null>(null);
  const [isPrivatePerson, setIsPrivatePerson] = useState(initialAddress?.isPrivatePerson ?? true);
  const [establishmentName, setEstablishmentName] = useState(initialAddress?.establishmentName ?? "");
  const router = useRouter();
  const checkoutItems = JSON.stringify(items.map(({ id, quantity }) => ({ productId: id, quantity })));
  const quoteKey = JSON.stringify([checkoutItems, appliedPromoCode, quoteRefresh]);
  const canQuote = promotionsEnabled && hydrated && inventory.status === "ready"
    && items.length > 0 && items.every(({ inStock }) => inStock);

  useEffect(() => {
    if (!canQuote) return;
    let current = true;
    quoteCheckoutOrder(checkoutItems, appliedPromoCode).then((result) => {
      if (current) setQuoteResult({ key: quoteKey, ...result });
    }).catch(() => {
      if (current) setQuoteResult({ key: quoteKey, message: "Не вдалося перевірити суму. Спробуйте ще раз." });
    });
    return () => { current = false; };
  }, [appliedPromoCode, canQuote, checkoutItems, quoteKey]);

  useEffect(() => {
    setCheckoutToken(crypto.randomUUID());
  }, []);

  useEffect(() => {
    if (state.status === "success" && state.orderId) {
      clear();
      router.replace(`/orders/${state.orderId}`);
    }
  }, [clear, router, state.orderId, state.status]);

  if (
    !hydrated ||
    inventory.status === "idle" ||
    inventory.status === "loading"
  ) {
    return <div className="cart-loading" role="status">Завантажуємо кошик…</div>;
  }

  if (inventory.status === "error") {
    return (
      <section className="cart-empty checkout-empty">
        <RefreshCw aria-hidden size={38} strokeWidth={1.4} />
        <h2>Не вдалося перевірити кошик</h2>
        <p>Оформлення призупинено, щоб не використати застарілі ціни.</p>
        <button
          className="store-primary-action"
          onClick={inventory.retry}
          type="button"
        >
          <RefreshCw aria-hidden size={18} strokeWidth={1.8} />
          Спробувати ще раз
        </button>
      </section>
    );
  }

  if (!items.length) {
    return (
      <section className="cart-empty checkout-empty">
        <PackageOpen aria-hidden size={38} strokeWidth={1.4} />
        <h2>Немає товарів для оформлення</h2>
        <p>Спочатку додайте хоча б один товар до кошика.</p>
        <Link className="store-primary-action" href="/catalog">
          Перейти до каталогу
        </Link>
      </section>
    );
  }

  if (items.some((item) => !item.inStock)) {
    return (
      <section className="cart-empty checkout-empty">
        <PackageOpen aria-hidden size={38} strokeWidth={1.4} />
        <h2>У кошику є недоступні товари</h2>
        <p>Поверніться до кошика та приберіть їх перед оформленням.</p>
        <Link className="store-primary-action" href="/cart">
          Повернутися до кошика
        </Link>
      </section>
    );
  }

  const localTotals = cartTotals(items, discountPercent);
  const currentQuote = quoteResult?.key === quoteKey ? quoteResult : null;
  const quote = currentQuote?.quote;
  const subtotal = quote?.item_subtotal ?? localTotals.subtotal;
  const discountAmount = quote?.savings ?? localTotals.discount;
  const total = quote?.merchandise_total ?? localTotals.total;
  const discountLabel = quote?.discount_label ?? `Знижка ${localTotals.percent}%`;
  const unsubmittedCode = manualPromoInput && normalizePromoCode(promoDraft) !== appliedPromoCode;

  return (
    <form action={formAction} className="checkout-layout">
      <input
        name="items"
        type="hidden"
        value={checkoutItems}
      />
      <input name="checkoutToken" type="hidden" value={checkoutToken} />
      {promotionsEnabled ? (
        <>
          <input name="appliedPromoCode" type="hidden" value={appliedPromoCode} />
          <input name="expectedPromotionTotal" type="hidden" value={quote ? Number(quote.merchandise_total).toFixed(2) : ""} />
        </>
      ) : null}

      <div className="checkout-fields">
        <section className="checkout-section" aria-labelledby="recipient-title">
          <div className="checkout-section-heading">
            <span>1</span>
            <h2 id="recipient-title">Одержувач</h2>
          </div>
          <div className="checkout-field-grid">
            <label className="checkout-field">
              <span>Ім’я</span>
              <input
                aria-describedby={
                  state.fieldErrors?.firstName
                    ? "checkout-first-name-error"
                    : undefined
                }
                aria-invalid={Boolean(state.fieldErrors?.firstName)}
                autoComplete="given-name"
                defaultValue={initialProfile.firstName}
                maxLength={80}
                minLength={2}
                name="firstName"
                required
              />
              {state.fieldErrors?.firstName ? (
                <small
                  className="checkout-field-error"
                  id="checkout-first-name-error"
                >
                  {state.fieldErrors.firstName}
                </small>
              ) : null}
            </label>
            <label className="checkout-field">
              <span>Прізвище</span>
              <input
                aria-describedby={
                  state.fieldErrors?.lastName
                    ? "checkout-last-name-error"
                    : undefined
                }
                aria-invalid={Boolean(state.fieldErrors?.lastName)}
                autoComplete="family-name"
                defaultValue={initialProfile.lastName}
                maxLength={80}
                minLength={2}
                name="lastName"
                required
              />
              {state.fieldErrors?.lastName ? (
                <small
                  className="checkout-field-error"
                  id="checkout-last-name-error"
                >
                  {state.fieldErrors.lastName}
                </small>
              ) : null}
            </label>
            <label className="checkout-field checkout-field-wide">
              <span>Телефон</span>
              <input
                aria-describedby={
                  state.fieldErrors?.phone
                    ? "checkout-phone-error"
                    : undefined
                }
                aria-invalid={Boolean(state.fieldErrors?.phone)}
                autoComplete="tel"
                defaultValue={initialProfile.phone}
                inputMode="tel"
                maxLength={22}
                name="phone"
                placeholder="+380..."
                required
                type="tel"
              />
              {state.fieldErrors?.phone ? (
                <small
                  className="checkout-field-error"
                  id="checkout-phone-error"
                >
                  {state.fieldErrors.phone}
                </small>
              ) : null}
            </label>
            <label className="checkout-check checkout-check-inline">
              <input checked={!isPrivatePerson} onChange={(event) => setIsPrivatePerson(!event.target.checked)} type="checkbox" />
              <span>Замовляю для закладу</span>
            </label>
            {isPrivatePerson ? <input name="isPrivatePerson" type="hidden" value="on" /> : (
              <label className="checkout-field">
                <span>Назва закладу <small>(необов’язково)</small></span>
                <input autoComplete="organization" value={establishmentName} onChange={(event) => setEstablishmentName(event.target.value)} maxLength={160} name="establishmentName" />
              </label>
            )}
          </div>
        </section>

        <section className="checkout-section" aria-labelledby="delivery-title">
          <div className="checkout-section-heading">
            <span>2</span>
            <h2 id="delivery-title">Доставка</h2>
          </div>
          <div className="checkout-field-grid">
            <NovaPoshtaFields
              apiUrl={apiUrl}
              fieldErrors={{
                city: state.fieldErrors?.city,
                deliveryDetails: state.fieldErrors?.deliveryDetails,
              }}
              initialAddress={initialAddress}
            />
            <label className="checkout-check">
              <input defaultChecked name="saveAddress" type="checkbox" />
              <span>Зберегти дані доставки</span>
            </label>
          </div>
        </section>

        <section className="checkout-section" aria-labelledby="payment-title">
          <div className="checkout-section-heading">
            <span>3</span>
            <h2 id="payment-title">Оплата</h2>
          </div>
          <div className="checkout-field-grid">
            <label className="checkout-field checkout-field-wide">
              <span>Спосіб оплати</span>
              <select defaultValue="cash_on_delivery" name="paymentMethod">
                <option value="cash_on_delivery">Післяплата</option>
                <option value="card_on_delivery">Карткою при отриманні</option>
                <option disabled value="card_online">
                  Онлайн карткою (скоро)
                </option>
              </select>
              <small>Онлайн-оплата ще не підключена. Переказ на рахунок тимчасово недоступний: реквізити уточнюються.</small>
            </label>
          </div>
          <fieldset className="checkout-extra">
            <legend>Додаткова інформація</legend>
            <label className="checkout-field">
              <span>Коментар (необов’язково)</span>
              <textarea maxLength={1000} name="note" rows={3} />
            </label>
            <label className="checkout-check">
              <input name="contactForClarification" type="checkbox" />
              <span>Зателефонувати мені, якщо потрібно уточнити замовлення</span>
            </label>
          </fieldset>
        </section>
      </div>

      <aside className="cart-summary checkout-summary">
        <h2>Ваше замовлення</h2>
        {inventory.changed ? (
          <p className="cart-sync-notice" role="status">
            Ціни або доступна кількість змінилися. Підсумок уже оновлено.
          </p>
        ) : null}
        <ul className="checkout-item-list" aria-label="Товари в замовленні" tabIndex={0}>
          {items.map((item) => (
            <li key={item.id}>
              <span>
                {item.name} × {item.quantity}
              </span>
              <strong>
                {priceFormatter.format(item.price * item.quantity)}
              </strong>
            </li>
          ))}
        </ul>
        {promotionsEnabled ? (
          <div className="checkout-promotion">
            {manualPromoInput ? <>
            <label className="checkout-field">
              <span>Промокод (необов’язково)</span>
              <input autoCapitalize="characters" autoComplete="off" maxLength={32}
                value={promoDraft} onChange={(event) => setPromoDraft(event.target.value)} />
            </label>
            <button type="button" className="checkout-inline-action" disabled={!promoDraft.trim() || pending}
              onClick={() => { setAppliedPromoCode(normalizePromoCode(promoDraft)); setQuoteRefresh((value) => value + 1); }}>
              Застосувати
            </button>
            {appliedPromoCode ? (
              <button type="button" className="checkout-inline-action" onClick={() => { setPromoDraft(""); setAppliedPromoCode(""); }}>
                Прибрати код
              </button>
            ) : null}
            </> : <Link href="/account#account-promotions">Активувати промокод в акаунті</Link>}
            {currentQuote?.message || state.status === "error" ? (
              <button type="button" className="checkout-inline-action" onClick={() => setQuoteRefresh((value) => value + 1)}>
                Оновити підсумок
              </button>
            ) : null}
            <p role={currentQuote?.message ? "alert" : "status"}>
              {currentQuote?.message ?? (!currentQuote ? "Перевіряємо суму…"
                : appliedPromoCode && quote?.discount_source !== "code" ? "Вже застосовано не меншу знижку." : "")}
            </p>
          </div>
        ) : null}
        <dl>
          <div>
            <dt>Товари</dt>
            <dd>{priceFormatter.format(subtotal)}</dd>
          </div>
          {discountAmount > 0 ? (
            <div className="checkout-discount">
              <dt>{discountLabel}</dt>
              <dd>-{priceFormatter.format(discountAmount)}</dd>
            </div>
          ) : null}
          <div>
            <dt>Доставка</dt>
            <dd>Оплачується окремо перевізнику</dd>
          </div>
        </dl>
        <p>
          Фінальну вартість доставки визначає перевізник після оформлення.
        </p>

        <div
          aria-live="polite"
          className={`checkout-message checkout-message-${state.status}`}
          role={state.status === "error" ? "alert" : "status"}
        >
          {state.message}
        </div>

        <div className="cart-summary-total">
          <span>Разом за товари</span>
          <strong>{priceFormatter.format(total)}</strong>
        </div>
        <button
          className="store-primary-action"
          disabled={pending || state.status === "success" || !checkoutToken || (promotionsEnabled && (!quote || unsubmittedCode))}
          type="submit"
        >
          {pending ? (
            <LoaderCircle aria-hidden className="auth-spinner" size={18} />
          ) : null}
          Підтвердити замовлення
        </button>
        <Link className="cart-continue" href="/cart">
          Повернутися до кошика
        </Link>
      </aside>
    </form>
  );
}
