import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  PackageSearch,
  ShoppingBag,
} from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";

import { ORDER_PERIODS, orderFilterParams, orderPeriodFrom, orderSince } from "../../../lib/admin/order-filters";
import { getAdminContext } from "../../../lib/auth/admin";
import { getApiUrl } from "../../../lib/env";
import {
  isOrderStatus,
  orderStatusLabels,
  type OrderStatus,
} from "../../../lib/orders";

import styles from "../operations.module.css";
import { AdminNavigation } from "../admin-navigation";
import { IntegrationRetryForm } from "../integration-retry-form";

export const metadata: Metadata = {
  title: "Огляд - DreamShop Admin",
  robots: {
    follow: false,
    index: false,
  },
};

type DashboardSummary = {
  customer_count: number;
  low_stock_count: number;
  orders_30d_count: number;
  out_of_stock_count: number;
  pending_order_count: number;
  processing_order_count: number;
  revenue_30d: number;
};

type RecentOrder = {
  created_at: string;
  customer_first_name: string;
  customer_last_name: string;
  delivery_city: string;
  id: string;
  order_number: number;
  status: OrderStatus;
  total: number;
};

type IntegrationSummary = {
  failed_count: number;
  oldest_pending_at: string | null;
  pending_count: number;
  processed_24h_count: number;
  retrying_count: number;
};

type FailedIntegrationEvent = {
  aggregate_id: string | null;
  attempts: number;
  created_at: string;
  event_type: string;
  id: number;
  last_error: string | null;
};

const priceFormatter = new Intl.NumberFormat("uk-UA", {
  currency: "UAH",
  maximumFractionDigits: 2,
  style: "currency",
});

const dateFormatter = new Intl.DateTimeFormat("uk-UA", {
  dateStyle: "medium",
  timeZone: "Europe/Kyiv",
});

const dateTimeFormatter = new Intl.DateTimeFormat("uk-UA", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Kyiv",
});

const integrationEventLabels: Record<string, string> = {
  "order.cancelled": "Скасування замовлення",
  "order.created": "Нове замовлення",
};

async function workerIsHealthy() {
  try {
    const response = await fetch(`${getApiUrl()}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });

    if (!response.ok) {
      return false;
    }

    const body = (await response.json()) as { status?: string };

    return body.status === "ok";
  } catch {
    return false;
  }
}

async function workerConfiguration(accessToken: string | undefined) {
  if (!accessToken) return null;
  try {
    const response = await fetch(`${getApiUrl()}/admin/health`, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${accessToken}` },
      redirect: "error",
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { status?: string; services?: { telegram?: boolean; telegramOrders?: boolean } };
    return body.status === "ok" && body.services ? body.services : null;
  } catch {
    return null;
  }
}

export default async function AdminDashboardPage({ searchParams }: {
  searchParams: Promise<{ period?: string }>;
}) {
  const { isAdmin, supabase, userId } = await getAdminContext();

  if (!userId) {
    redirect("/auth");
  }

  if (!isAdmin) {
    redirect("/account");
  }

  const chosenPeriod = orderPeriodFrom((await searchParams).period);
  const period = chosenPeriod === "all" ? "30d" : chosenPeriod;
  const periodOptions = ORDER_PERIODS.filter(({ value }) => value !== "all");
  const periodLabel = periodOptions.find(({ value }) => value === period)?.label ?? "30 днів";
  const since = orderSince(period);
  const ordersHref = `/admin/orders?${orderFilterParams({ period, query: "", status: null })}`;

  const workerConfigurationResult = supabase.auth.getSession().then(({ data }) => workerConfiguration(data.session?.access_token));

  const [
    summaryResult,
    ordersResult,
    stockResult,
    integrationSummaryResult,
    failedEventsResult,
    workerHealthy,
    selectedCounts,
    selectedRevenue,
    popularResult,
    showcaseCategoriesResult,
    workerServices,
  ] = await Promise.all([
    supabase.rpc("get_admin_dashboard_summary"),
    supabase
      .from("orders")
      .select(
        "id,order_number,status,total,customer_first_name,customer_last_name,delivery_city,created_at",
      )
      .in("status", ["pending", "processing"])
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("products")
      .select(
        "id,name,in_stock,stock_quantity,category:categories!products_category_id_fkey(name)",
      )
      .eq("is_active", true)
      .or("stock_quantity.lte.5,in_stock.eq.false")
      .order("stock_quantity", { ascending: true, nullsFirst: true })
      .limit(8),
    supabase.rpc("get_admin_integration_summary"),
    supabase.rpc("get_admin_failed_integration_events", { p_limit: 8 }),
    workerIsHealthy(),
    since && period !== "30d" ? supabase.rpc("get_admin_order_status_counts", { p_since: since }) : null,
    since && period !== "30d" ? supabase.rpc("get_admin_order_summary", { p_since: since, p_status: "delivered" }) : null,
    supabase.from("products").select("id,name", { count: "exact" }).eq("is_active", true).eq("is_popular", true)
      .order("sort_order").order("name").limit(5),
    supabase.from("categories").select("id,name", { count: "exact" })
      .eq("is_active", true).eq("show_in_showcase", true).order("sort_order").order("name").limit(5),
    workerConfigurationResult,
  ]);

  if (
    summaryResult.error ||
    ordersResult.error ||
    stockResult.error
  ) {
    throw new Error("Unable to load the admin dashboard.");
  }

  const summary = (summaryResult.data?.[0] ?? {
    customer_count: 0,
    low_stock_count: 0,
    orders_30d_count: 0,
    out_of_stock_count: 0,
    pending_order_count: 0,
    processing_order_count: 0,
    revenue_30d: 0,
  }) as DashboardSummary;
  const recentOrders = (ordersResult.data ?? [])
    .filter((order) => isOrderStatus(order.status))
    .map((order) => order as RecentOrder);
  const stockProducts = stockResult.data ?? [];
  const integrationAvailable =
    !integrationSummaryResult.error && !failedEventsResult.error &&
    Boolean(integrationSummaryResult.data?.[0]);
  const integrationSummary = ((integrationAvailable
    ? integrationSummaryResult.data?.[0]
    : null) ?? {
    failed_count: 0,
    oldest_pending_at: null,
    pending_count: 0,
    processed_24h_count: 0,
    retrying_count: 0,
  }) as IntegrationSummary;
  const failedEvents = (integrationAvailable
    ? failedEventsResult.data ?? []
    : []) as FailedIntegrationEvent[];
  const attentionCount =
    Number(summary.low_stock_count) + Number(summary.out_of_stock_count);

  const periodOrders = selectedCounts
    ? selectedCounts.error ? null : (selectedCounts.data ?? [])
        .filter((row) => row.status !== "cancelled")
        .reduce((sum, row) => sum + Number(row.order_count), 0)
    : Number(summary.orders_30d_count);
  const periodRevenue = selectedRevenue
    ? selectedRevenue.error ? null : Number(selectedRevenue.data?.[0]?.order_total ?? 0)
    : Number(summary.revenue_30d);

  const metrics = [
    {
      href: "/admin/orders?status=pending",
      label: "Нові замовлення",
      value: summary.pending_order_count,
    },
    {
      href: "/admin/orders?status=processing",
      label: "В обробці / до відправлення",
      value: summary.processing_order_count,
    },
    {
      href: ordersHref,
      label: `Замовлень за ${periodLabel}`,
      value: periodOrders ?? "Недоступно",
    },
    {
      label: `Виторг за ${periodLabel} · доставлені`,
      value: periodRevenue === null ? "Недоступно" : priceFormatter.format(periodRevenue),
    },
    {
      href: "/admin/customers",
      label: "Клієнтів",
      value: summary.customer_count,
    },
    {
      href: "#inventory-attention",
      label: "Залишки: увага",
      value: attentionCount,
    },
  ];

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
          <strong>Огляд</strong>
        </div>
        <Link className="icon-button" href="/account" title="До акаунта">
          <ArrowLeft aria-hidden size={20} strokeWidth={1.8} />
          <span className="sr-only">До акаунта</span>
        </Link>
      </header>

      <div className="admin-layout">
        <AdminNavigation active="dashboard" />

        <div className="admin-content">
          <header className="admin-page-heading">
            <div>
              <p>Керування магазином</p>
              <h1>Огляд роботи</h1>
            </div>
          </header>

          <nav aria-label="Період статистики" className="admin-order-filters">
            {periodOptions.map(({ value, label }) => (
              <Link
                aria-current={period === value ? "page" : undefined}
                href={value === "30d" ? "/admin/dashboard" : `/admin/dashboard?period=${value}`}
                key={value}
              >{label}</Link>
            ))}
          </nav>
          <div className={`admin-dashboard-metrics ${styles.metricGrid}`}>
            {metrics.map((metric) => {
              const content = (
                <>
                  <span className="admin-dashboard-metric-label">
                    {metric.label}
                  </span>
                  <strong className="admin-dashboard-metric-value">
                    {metric.value}
                  </strong>
                </>
              );

              return metric.href ? (
                <Link href={metric.href} key={metric.label}>
                  {content}
                </Link>
              ) : (
                <div key={metric.label}>{content}</div>
              );
            })}
          </div>

          <div className="admin-dashboard-grid">
            <section aria-labelledby="recent-orders-title">
              <header className="admin-dashboard-section-heading">
                <div>
                  <ShoppingBag aria-hidden size={20} strokeWidth={1.7} />
                  <h2 id="recent-orders-title">Потребують обробки ({recentOrders.length})</h2>
                </div>
                <Link href="/admin/orders">
                  Усі замовлення
                  <ArrowRight aria-hidden size={16} strokeWidth={1.8} />
                </Link>
              </header>

              <div className="admin-dashboard-orders">
                {recentOrders.length ? (
                  recentOrders.map((order) => (
                    <article
                      className="admin-dashboard-order-row"
                      key={order.id}
                    >
                      <div>
                        <strong>№{order.order_number}</strong>
                        <span>
                          {dateFormatter.format(new Date(order.created_at))}
                        </span>
                      </div>
                      <div>
                        <strong>
                          {order.customer_first_name} {order.customer_last_name}
                        </strong>
                        <span>{order.delivery_city}</span>
                      </div>
                      <div>
                        <strong>{priceFormatter.format(order.total)}</strong>
                        <span
                          className={`admin-order-status admin-order-status-${order.status}`}
                        >
                          {orderStatusLabels[order.status]}
                        </span>
                      </div>
                      <Link
                        className="admin-row-button"
                        href={`/admin/orders/${order.id}`}
                        title={`Відкрити замовлення №${order.order_number}`}
                      >
                        <ArrowUpRight
                          aria-hidden
                          size={17}
                          strokeWidth={1.8}
                        />
                        <span className="sr-only">
                          Відкрити замовлення №{order.order_number}
                        </span>
                      </Link>
                    </article>
                  ))
                ) : (
                  <div className="admin-empty">
                    <ShoppingBag aria-hidden size={25} strokeWidth={1.5} />
                    <p>Немає замовлень, які потребують обробки</p>
                  </div>
                )}
              </div>
            </section>

            <section
              aria-labelledby="inventory-attention-title"
              id="inventory-attention"
            >
              <header className="admin-dashboard-section-heading">
                <div>
                  <AlertTriangle aria-hidden size={20} strokeWidth={1.7} />
                  <h2 id="inventory-attention-title">Контроль залишків ({attentionCount})</h2>
                </div>
                <Link href="/admin">
                  Каталог
                  <ArrowRight aria-hidden size={16} strokeWidth={1.8} />
                </Link>
              </header>

              <div className="admin-inventory-list">
                {stockProducts.length ? (
                  stockProducts.map((product) => {
                    const isOut =
                      !product.in_stock || product.stock_quantity === 0;

                    return (
                      <article className="admin-inventory-row" key={product.id}>
                        <div>
                          <strong>{product.name}</strong>
                          <span>{product.category?.name ?? "Без категорії"}</span>
                        </div>
                        <span
                          className={
                            isOut
                              ? "admin-stock-state is-out"
                              : "admin-stock-state"
                          }
                        >
                          {isOut
                            ? "Немає"
                            : `${product.stock_quantity ?? 0} шт.`}
                        </span>
                        <Link
                          className="admin-row-button"
                          href={`/admin/products/${product.id}`}
                          title={`Редагувати ${product.name}`}
                        >
                          <ArrowUpRight
                            aria-hidden
                            size={16}
                            strokeWidth={1.8}
                          />
                          <span className="sr-only">
                            Редагувати {product.name}
                          </span>
                        </Link>
                      </article>
                    );
                  })
                ) : (
                  <div className="admin-empty">
                    <PackageSearch aria-hidden size={25} strokeWidth={1.5} />
                    <p>Критичних залишків немає</p>
                  </div>
                )}
              </div>
            </section>
          </div>

          <section className="admin-section" aria-labelledby="dashboard-home-management">
            <h2 id="dashboard-home-management">Головна сторінка</h2>
            <nav className={styles.dashboardLinks} aria-label="Керування головною сторінкою">
              <Link href="/admin/appearance">Налаштувати оформлення</Link>
              <Link href="/">Переглянути вітрину</Link>
            </nav>
            <details className={styles.dashboardDisclosure}>
              <summary>Категорії на вітрині {showcaseCategoriesResult.count !== null ? `(${showcaseCategoriesResult.count})` : ""}</summary>
              {showcaseCategoriesResult.error ? <p>Список категорій недоступний.</p> : showcaseCategoriesResult.data.length ? (
                <ul>{showcaseCategoriesResult.data.map(({ id, name }) => <li key={id}><Link href={`/admin/categories/${id}`}>{name}</Link></li>)}</ul>
              ) : <p>Немає категорій, позначених для вітрини.</p>}
            </details>
            <details className={styles.dashboardDisclosure}>
              <summary>Популярні товари {popularResult.count !== null ? `(${popularResult.count})` : ""}</summary>
              {popularResult.error ? <p>Список популярних товарів недоступний.</p> : popularResult.data.length ? (
                <ul>{popularResult.data.map(({ id, name }) => <li key={id}><Link href={`/admin/products/${id}`}>{name}</Link></li>)}</ul>
              ) : <p>Позначте товари як популярні в каталозі.</p>}
            </details>
          </section>

          <section
            aria-labelledby="integration-monitor-title"
            className="admin-integration-monitor"
          >
            <header className="admin-dashboard-section-heading">
              <div>
                <Activity aria-hidden size={20} strokeWidth={1.7} />
                <h2 id="integration-monitor-title">Інтеграції та Telegram</h2>
              </div>
              <span
                className={
                  workerHealthy && integrationAvailable
                    ? "admin-service-state is-online"
                    : "admin-service-state is-offline"
                }
              >
                {workerHealthy && integrationAvailable ? (
                  <CircleCheck aria-hidden size={15} strokeWidth={1.9} />
                ) : (
                  <AlertTriangle aria-hidden size={15} strokeWidth={1.9} />
                )}
                {!integrationAvailable
                  ? "Моніторинг недоступний"
                  : workerHealthy
                    ? "Worker працює"
                    : "Worker недоступний"}
              </span>
            </header>

            <dl className="admin-integration-metrics" aria-label="Стан сервісів">
              {([["Telegram-вхід", workerServices?.telegram], ["Сповіщення про замовлення", workerServices?.telegramOrders]] as const).map(([name, enabled]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>
                    {enabled === true ? "Налаштовано" : enabled === false ? "Вимкнено" : "Недоступно"}
                  </dd>
                </div>
              ))}
            </dl>
            <dl className="admin-integration-metrics" aria-label="Черга сповіщень">
              <div>
                <dt>Очікують</dt>
                <dd>{integrationAvailable ? integrationSummary.pending_count : "—"}</dd>
              </div>
              <div>
                <dt>Повторюються</dt>
                <dd>{integrationAvailable ? integrationSummary.retrying_count : "—"}</dd>
              </div>
              <div>
                <dt>Потребують уваги</dt>
                <dd>{integrationAvailable ? integrationSummary.failed_count : "—"}</dd>
              </div>
              <div>
                <dt>Надіслано за 24 год.</dt>
                <dd>{integrationAvailable ? integrationSummary.processed_24h_count : "—"}</dd>
              </div>
            </dl>

            {integrationSummary.oldest_pending_at ? (
              <p className="admin-integration-oldest">
                Найстаріша подія в черзі: {dateTimeFormatter.format(
                  new Date(integrationSummary.oldest_pending_at),
                )}
              </p>
            ) : null}

            {!integrationAvailable ? (
              <div className="admin-integration-warning" role="status">
                <AlertTriangle aria-hidden size={22} strokeWidth={1.6} />
                <p>
                  Не вдалося отримати стан черги. Замовлення та каталог
                  продовжують працювати.
                </p>
              </div>
            ) : failedEvents.length ? (
              <div className="admin-integration-list">
                {failedEvents.map((event) => (
                  <article className="admin-integration-row" key={event.id}>
                    <div>
                      <strong>
                        {integrationEventLabels[event.event_type] ??
                          event.event_type}
                      </strong>
                      <span>
                        {dateTimeFormatter.format(new Date(event.created_at))}
                        {event.aggregate_id
                          ? ` · ${event.aggregate_id.slice(0, 8)}`
                          : ""}
                      </span>
                    </div>
                    <span>{event.attempts} спроб</span>
                    <span>{event.last_error ?? "Невідома помилка"}</span>
                    <IntegrationRetryForm eventId={event.id} />
                  </article>
                ))}
              </div>
            ) : integrationSummary.failed_count > 0 ||
                integrationSummary.pending_count > 0 ||
                integrationSummary.retrying_count > 0 ? (
              <div className="admin-integration-warning" role="status">
                <AlertTriangle aria-hidden size={22} strokeWidth={1.6} />
                <p>
                  {integrationSummary.failed_count > 0
                    ? "У черзі є повідомлення, що потребують уваги."
                    : "Є повідомлення, які ще очікують надсилання."}
                </p>
              </div>
            ) : (
              <div className="admin-integration-ok">
                <CircleCheck aria-hidden size={22} strokeWidth={1.6} />
                <p>Невідправлених повідомлень немає</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
