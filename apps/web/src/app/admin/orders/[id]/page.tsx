import { ArrowLeft, Clock3, PackageOpen, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { getAdminContext } from "../../../../lib/auth/admin";
import { publicMediaUrl } from "../../../../lib/media-url";
import {
  isOrderStatus,
  orderStatusLabels,
  type OrderStatus,
} from "../../../../lib/orders";

import styles from "../../operations.module.css";
import { CopyOrderValue } from "../copy-value";
import { AdminNavigation } from "../../admin-navigation";
import { OrderStatusForm } from "../order-status-form";
import { OrderTrackingForm } from "../order-tracking-form";

export const metadata: Metadata = {
  title: "Деталі замовлення - DreamShop Admin",
  robots: {
    follow: false,
    index: false,
  },
};

type AdminOrderPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ back?: string }>;
};

type HistoryItem = {
  created_at: string;
  id: number;
  status: OrderStatus;
};

const priceFormatter = new Intl.NumberFormat("uk-UA", {
  currency: "UAH",
  maximumFractionDigits: 2,
  style: "currency",
});

const dateFormatter = new Intl.DateTimeFormat("uk-UA", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Kyiv",
});

const deliveryLabels: Record<string, string> = {
  address: "Адресна доставка",
  post_office: "Відділення пошти",
  schedule: "За розкладом",
  taxi: "Таксі",
};

const paymentLabels: Record<string, string> = {
  bank_transfer: "Переказ на рахунок",
  card_on_delivery: "Карткою при отриманні",
  card_online: "Онлайн карткою",
  cash_on_delivery: "Післяплата",
};

export default async function AdminOrderPage({
  params,
  searchParams,
}: AdminOrderPageProps) {
  const { isAdmin, supabase, userId } = await getAdminContext();

  if (!userId) {
    redirect("/auth");
  }

  if (!isAdmin) {
    redirect("/account");
  }

  const [{ id }, { back }] = await Promise.all([params, searchParams]);
  const backLink = typeof back === "string" &&
    /^\/admin\/(?:orders|customers\/[0-9a-f-]{36})(?:\?[^#\\\r\n]*)?$/i.test(back) &&
    back.length <= 1000 ? back : "/admin/orders";
  const backLabel = backLink.startsWith("/admin/customers/") ? "До картки клієнта" : "До замовлень";
  const [orderResult, historyResult] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id,order_number,status,subtotal,discount_amount,delivery_amount,total,customer_first_name,customer_last_name,customer_phone,delivery_city,delivery_method,delivery_details,establishment_name,is_private_person,payment_method,contact_for_clarification,customer_note,tracking_number,created_at,items:order_items(id,product_name,product_image_object_key,unit_price,quantity)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("order_status_history")
      .select("id,status,created_at")
      .eq("order_id", id)
      .order("created_at")
      .order("id"),
  ]);

  if (orderResult.error || !orderResult.data) {
    notFound();
  }

  if (historyResult.error) {
    throw new Error("Unable to load order history.");
  }

  const order = orderResult.data;
  const history = (historyResult.data ?? []).filter(
    (item): item is HistoryItem => isOrderStatus(item.status),
  );

  return (
    <main className="admin-page">
      <header className="admin-header">
        <Image
          className="admin-logo"
          src="/logo-name.PNG"
          alt="DreamShop"
          width={180}
          height={144}
          priority
        />
        <div className="admin-header-title">
          <span>Адмін-панель</span>
          <strong>Замовлення №{order.order_number}</strong>
        </div>
        <Link className="icon-button" href={backLink} title={backLabel}>
          <ArrowLeft aria-hidden size={20} strokeWidth={1.8} />
          <span className="sr-only">{backLabel}</span>
        </Link>
      </header>

      <div className="admin-layout">
        <AdminNavigation active="orders" />

        <div className="admin-content">
          <header className={`admin-page-heading ${styles.detailHeading}`}>
            <div>
              <p>{dateFormatter.format(new Date(order.created_at))}</p>
              <div className={styles.detailTitle}>
                <h1>Замовлення №{order.order_number}</h1>
                <span className={`admin-order-status admin-order-status-${order.status}`}>
                  {orderStatusLabels[order.status]}
                </span>
              </div>
            </div>
          </header>

          <div className="admin-order-detail-grid">
            <div>
              <section className="admin-section" aria-labelledby="order-items">
                <div className="admin-section-title">
                  <PackageOpen aria-hidden size={21} strokeWidth={1.8} />
                  <h2 id="order-items">Товари</h2>
                </div>
                <div className="admin-order-items">
                  {order.items.map((item) => (
                    <div className="admin-order-item" key={item.id}>
                      <span className="admin-order-item-media">
                        {item.product_image_object_key ? (
                          <Image
                            alt=""
                            fill
                            sizes="58px"
                            src={publicMediaUrl(item.product_image_object_key)}
                          />
                        ) : (
                          <PackageOpen
                            aria-hidden
                            size={21}
                            strokeWidth={1.4}
                          />
                        )}
                      </span>
                      <span>
                        <strong>{item.product_name}</strong>
                        <small className={styles.itemNumbers}>
                          {item.quantity} ×{" "}
                          {priceFormatter.format(item.unit_price)}
                        </small>
                      </span>
                      <b className={styles.itemNumbers}>
                        {priceFormatter.format(
                          item.unit_price * item.quantity,
                        )}
                      </b>
                    </div>
                  ))}
                  <div className="admin-order-total">
                    <dl>
                      <div>
                        <dt>Товари</dt>
                        <dd>{priceFormatter.format(order.subtotal)}</dd>
                      </div>
                      {order.discount_amount > 0 ? (
                        <div className="order-discount">
                          <dt>Знижка</dt>
                          <dd>-{priceFormatter.format(order.discount_amount)}</dd>
                        </div>
                      ) : null}
                      {order.delivery_amount > 0 ? (
                        <div>
                          <dt>Доставка</dt>
                          <dd>{priceFormatter.format(order.delivery_amount)}</dd>
                        </div>
                      ) : (
                        <div>
                          <dt>Доставка</dt>
                          <dd>Оплачується окремо перевізнику</dd>
                        </div>
                      )}
                    </dl>
                    <span>
                      {order.delivery_amount > 0 ? "Разом" : "Разом за товари"}
                    </span>
                    <strong>{priceFormatter.format(order.total)}</strong>
                  </div>
                </div>
              </section>

              <section className="admin-section" aria-labelledby="customer-info">
                <div className="admin-section-title">
                  <UserRound aria-hidden size={21} strokeWidth={1.8} />
                  <h2 id="customer-info">Одержувач і доставка</h2>
                </div>
                <dl className="admin-order-details">
                  <div>
                    <dt>Одержувач</dt>
                    <dd>
                      {order.customer_first_name} {order.customer_last_name}
                    </dd>
                  </div>
                  <div>
                    <dt>Телефон</dt>
                    <dd className={styles.copyRow}>
                      <a href={`tel:${order.customer_phone}`}>{order.customer_phone}</a>
                      <CopyOrderValue label="телефон" value={order.customer_phone} />
                    </dd>
                  </div>
                  <div>
                    <dt>Доставка</dt>
                    <dd>
                      {deliveryLabels[order.delivery_method] ??
                        order.delivery_method}
                    </dd>
                  </div>
                  <div>
                    <dt>Місто та адреса</dt>
                    <dd className={styles.copyRow}>
                      <span>{order.delivery_city}, {order.delivery_details}</span>
                      <CopyOrderValue label="адресу доставки" value={`${order.delivery_city}, ${order.delivery_details}`} />
                    </dd>
                  </div>
                  <div>
                    <dt>Оплата</dt>
                    <dd>
                      {paymentLabels[order.payment_method] ??
                        order.payment_method}
                    </dd>
                  </div>
                  {order.tracking_number ? (
                    <div>
                      <dt>ТТН Нової пошти</dt>
                      <dd className={`order-tracking-number ${styles.copyRow}`}>
                        <span>{order.tracking_number}</span>
                        <CopyOrderValue label="ТТН" value={order.tracking_number} />
                      </dd>
                    </div>
                  ) : null}
                  {order.establishment_name ? (
                    <div>
                      <dt>Заклад</dt>
                      <dd>{order.establishment_name}</dd>
                    </div>
                  ) : null}
                  {order.customer_note ? (
                    <div className="admin-order-details-wide">
                      <dt>Коментар</dt>
                      <dd>{order.customer_note}</dd>
                    </div>
                  ) : null}
                </dl>
              </section>
            </div>

            <aside className="admin-order-sidebar">
              <section>
                <h2>Змінити статус</h2>
                <OrderStatusForm
                  deliveryMethod={order.delivery_method}
                  orderId={order.id}
                  status={order.status}
                />
              </section>
              {order.status === "shipped" &&
              order.delivery_method === "post_office" ? (
                <section>
                  <h2>ТТН відправлення</h2>
                  <OrderTrackingForm
                    orderId={order.id}
                    trackingNumber={order.tracking_number}
                  />
                </section>
              ) : null}
              <section>
                <h2>
                  <Clock3 aria-hidden size={18} strokeWidth={1.8} />
                  Історія
                </h2>
                {history.length ? <ol className={styles.orderHistory}>
                  {history.map((item) => (
                    <li key={item.id}>
                      <strong>{orderStatusLabels[item.status]}</strong>
                      <time dateTime={item.created_at}>
                        {dateFormatter.format(new Date(item.created_at))}
                      </time>
                    </li>
                  ))}
                </ol> : <p>Змін статусу ще немає.</p>}
              </section>
            </aside>
          </div>
        </div>
      </div>
    </main>
  );
}
