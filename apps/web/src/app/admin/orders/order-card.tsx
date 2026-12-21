import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { orderStatusLabels, type OrderStatus } from "../../../lib/orders";
import styles from "../operations.module.css";

type OrderCardProps = {
  id: string;
  number: number;
  status: OrderStatus;
  createdAt: string;
  total: string;
  subject: ReactNode;
  detail?: ReactNode;
  back?: string;
};

const dateTime = new Intl.DateTimeFormat("uk-UA", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Kyiv",
});

export function AdminOrderCard({ id, number, status, createdAt, total, subject, detail, back }: OrderCardProps) {
  const date = new Date(createdAt);
  const query = back ? `?${new URLSearchParams({ back })}` : "";
  return (
    <article className={styles.orderCard}>
      <div className={styles.orderCardNumber}><strong>№{number}</strong></div>
      <div className={styles.orderCardWho}><strong>{subject}</strong>{detail ? <small>{detail}</small> : null}</div>
      <div className={styles.orderCardTotal}>
        <strong>{total}</strong>
        <time dateTime={createdAt}>{dateTime.format(date)}</time>
      </div>
      <span className={`admin-order-status admin-order-status-${status} ${styles.orderCardBadge}`}>
        {orderStatusLabels[status]}
      </span>
      <Link className={styles.cardLink} href={`/admin/orders/${id}${query}`} aria-label={`Відкрити замовлення №${number}`}>
        Відкрити замовлення <ArrowRight aria-hidden size={17} strokeWidth={1.8} />
      </Link>
    </article>
  );
}
