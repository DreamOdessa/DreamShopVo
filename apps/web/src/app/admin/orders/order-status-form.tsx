"use client";

import { LoaderCircle } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  orderStatusLabels,
  orderStatusTransitions,
  type OrderStatus,
} from "../../../lib/orders";

import { initialAdminActionState } from "../action-state";
import styles from "../operations.module.css";
import { updateOrderStatus } from "./actions";

type OrderStatusFormProps = {
  deliveryMethod: string;
  orderId: string;
  status: OrderStatus;
};

export function OrderStatusForm({
  deliveryMethod,
  orderId,
  status,
}: OrderStatusFormProps) {
  const [state, formAction, pending] = useActionState(
    updateOrderStatus,
    initialAdminActionState,
  );
  const router = useRouter();
  const availableStatuses = orderStatusTransitions[status];
  const [nextStatus, setNextStatus] = useState<OrderStatus>(
    availableStatuses[0] ?? status,
  );

  const [tracking, setTracking] = useState("");
  const [cancelConfirmed, setCancelConfirmed] = useState(false);
  const selectedStatus = availableStatuses.includes(nextStatus) ? nextStatus : availableStatuses[0] ?? status;

  useEffect(() => {
    if (state.status !== "success") {
      return;
    }

    const refreshTimer = window.setTimeout(() => router.refresh(), 1500);
    return () => window.clearTimeout(refreshTimer);
  }, [router, state.status]);

  if (!availableStatuses.length) {
    return (
      <p className="admin-order-terminal">
        Фінальний статус: {orderStatusLabels[status]}
      </p>
    );
  }

  return (
    <form action={formAction} className="admin-order-status-form">
      <input name="orderId" type="hidden" value={orderId} />
      <input name="currentStatus" type="hidden" value={status} />
      <label>
        <span>Новий статус</span>
        <select
          name="status"
          onChange={(event) => {
            setNextStatus(event.target.value as OrderStatus);
            setCancelConfirmed(false);
          }}
          value={selectedStatus}
        >
          {availableStatuses.map((nextStatus) => (
            <option key={nextStatus} value={nextStatus}>
              {orderStatusLabels[nextStatus]}
            </option>
          ))}
        </select>
      </label>
      {selectedStatus === "shipped" && deliveryMethod === "post_office" ? (
        <label>
          <span>ТТН Нової пошти</span>
          <input
            autoComplete="off"
            inputMode="numeric"
            maxLength={14}
            minLength={14}
            name="trackingNumber"
            aria-describedby={`tracking-hint-${orderId}`}
            onChange={(event) => setTracking(event.target.value)}
            value={tracking}
            pattern="[0-9]{14}"
            placeholder="14 цифр"
            required
            type="text"
          />
          <small id={`tracking-hint-${orderId}`} className={styles.formsHint}>Для відправлення Новою поштою потрібна ТТН із 14 цифр.</small>
        </label>
      ) : null}
      {selectedStatus === "cancelled" ? <label className={styles.confirmLabel}>
        <input type="checkbox" required checked={cancelConfirmed} onChange={(event) => setCancelConfirmed(event.target.checked)} />
        <span>Підтверджую скасування замовлення</span>
      </label> : null}
      <button className="admin-submit-button" disabled={pending || (selectedStatus === "cancelled" && !cancelConfirmed)} type="submit">
        {pending ? (
          <LoaderCircle aria-hidden className="auth-spinner" size={17} />
        ) : null}
        Оновити статус
      </button>
      <p
        aria-live="polite"
        className={`admin-message admin-message-${state.status}`}
        role={state.status === "error" ? "alert" : "status"}
      >
        {state.message}
      </p>
    </form>
  );
}
