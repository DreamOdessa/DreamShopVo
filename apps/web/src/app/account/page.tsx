import {
  ArrowUpRight,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Heart,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MapPin,
  PackageOpen,
  RotateCcw,
  ShoppingBag,
  ShieldCheck,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { signOut } from "../auth/actions";
import {
  isOrderStatus,
  orderStatusLabels,
  type OrderStatus,
} from "../../lib/orders";
import { storePromotionsEnabled, withStorePromotions } from "../../lib/store-promotions";
import type { Json } from "../../lib/supabase/database.types";
import { createClient } from "../../lib/supabase/server";
import { isFutureJwtError } from "../../lib/supabase/fetch";
import { isTelegramAuthEmail } from "../../lib/auth/telegram";

import {
  markAllNotificationsRead,
  markNotificationRead,
  openAdmin,
} from "./actions";
import { AccountLoyalty } from "./account-loyalty";
import { DeleteAddressButton } from "./delete-address-button";
import { AccountPromotionForm } from "./promotion-form";
import { ProfileForm } from "./profile-form";
import { StoreFooter } from "../../components/storefront/store-footer";
import { StoreHeader } from "../../components/storefront/store-header";

export const metadata: Metadata = {
  title: "Мій акаунт - DreamShop",
  robots: {
    index: false,
    follow: false,
  },
};

type Profile = {
  avatar_url: string | null;
  contact_phone: string | null;
  discount_percent: number;
  email: string | null;
  first_name: string;
  last_name: string | null;
  phone: string | null;
  role: "admin" | "customer" | "tester";
};

type AccountNotification = {
  body: string;
  data: Json;
  created_at: string;
  id: string;
  order_id: string | null;
  read_at: string | null;
  title: string;
};

function notificationTarget({ data, order_id }: AccountNotification) {
  if (order_id) return { href: `/orders/${order_id}`, label: "Відкрити замовлення" };
  if (!data || typeof data !== "object" || Array.isArray(data) || data.kind !== "product_restock") return null;
  const slug = data.product_slug;
  if (typeof slug !== "string" || slug.length > 180 || slug === "." || slug === ".." || !/^[\p{L}\p{N}_.-]+$/u.test(slug)) return null;
  return { href: `/product/${encodeURIComponent(slug)}`, label: "Переглянути товар" };
}

type SavedAddress = {
  city: string;
  delivery_details: string;
  delivery_method: "address" | "post_office" | "schedule" | "taxi";
  first_name: string;
  id: string;
  is_default: boolean;
  label: string;
  last_name: string;
  phone: string;
};

const deliveryMethodLabels: Record<SavedAddress["delivery_method"], string> = {
  address: "Адресна доставка",
  post_office: "Нова пошта",
  schedule: "За розкладом",
  taxi: "Таксі",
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

const promotionDateFormatter = new Intl.DateTimeFormat("uk-UA", { dateStyle: "medium", timeZone: "UTC" });

const notificationDateFormatter = new Intl.DateTimeFormat("uk-UA", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Kyiv",
});

const orderHistoryFilters = [
  { value: "all", label: "Усі" },
  { value: "active", label: "Активні" },
  { value: "closed", label: "Завершені" },
] as const;

type AccountPageProps = {
  searchParams: Promise<{ orders?: string | string[] }>;
};

export default async function AccountPage({ searchParams }: AccountPageProps) {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (claimsError || !userId) {
    redirect("/auth?next=/account");
  }

  const { orders: orderFilterValue } = await searchParams;
  const orderFilter = orderFilterValue === "active" || orderFilterValue === "closed"
    ? orderFilterValue
    : "all";

  const promotionsEnabled = storePromotionsEnabled();
  const [
    initialProfileResult,
    ordersResult,
    notificationsResult,
    addressResult,
    claimedPromotions,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "first_name,last_name,email,phone,contact_phone,avatar_url,discount_percent,role",
      )
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("orders")
      .select(
        "id,order_number,status,total,discount_amount,created_at,items:order_items(id,product_name,quantity)",
        { count: "exact" },
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("notifications")
      .select("id,title,body,order_id,read_at,created_at,data")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("customer_addresses")
      .select(
        "id,label,first_name,last_name,phone,city,delivery_method,delivery_details,is_default",
      )
      .eq("user_id", userId)
      .order("is_default", { ascending: false })
      .order("updated_at", { ascending: false }),
    promotionsEnabled
      ? withStorePromotions(supabase).rpc("get_claimed_store_promo_codes").then(
          (result) => ({ data: result.data, error: result.error }),
          () => ({ data: null, error: true }),
        )
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (initialProfileResult.error) {
    console.error("Account profile query failed", {
      code: initialProfileResult.error.code,
      message: initialProfileResult.error.message,
    });

    if (isFutureJwtError(initialProfileResult.error)) {
      const retryPath = orderFilterValue === "active" || orderFilterValue === "closed"
        ? `/account?orders=${orderFilterValue}`
        : "/account";
      return (
        <main className="session-error-page">
          <section aria-labelledby="session-error-title" className="session-error-content">
            <p>Мій акаунт</p>
            <h1 id="session-error-title">Не вдалося підтвердити сеанс</h1>
            <span>Акаунт не відкрився. Спробуйте оновити сторінку. Якщо помилка повториться, зверніться до підтримки. Виходити з акаунта не потрібно.</span>
            <div className="session-error-actions">
              <a href={retryPath}>
                <RotateCcw aria-hidden size={18} strokeWidth={1.8} />
                Оновити сторінку
              </a>
            </div>
          </section>
        </main>
      );
    }

    throw new Error("Unable to load the authenticated account.");
  }

  let profileData = initialProfileResult.data;

  if (!profileData) {
    const { error: ensureProfileError } = await supabase.rpc(
      "ensure_my_profile",
    );

    if (ensureProfileError) {
      console.error("Account profile recovery failed", {
        code: ensureProfileError.code,
        message: ensureProfileError.message,
      });
    } else {
      const recoveredProfileResult = await supabase
        .from("profiles")
        .select(
          "first_name,last_name,email,phone,contact_phone,avatar_url,discount_percent,role",
        )
        .eq("id", userId)
        .maybeSingle();

      if (recoveredProfileResult.error) {
        console.error("Recovered account profile query failed", {
          code: recoveredProfileResult.error.code,
          message: recoveredProfileResult.error.message,
        });
      } else {
        profileData = recoveredProfileResult.data;
      }
    }
  }

  const optionalQueryErrors = [
    ["orders", ordersResult.error],
    ["notifications", notificationsResult.error],
    ["address", addressResult.error],
  ].filter((entry) => entry[1]);

  optionalQueryErrors.forEach(([section, error]) => {
    const queryError = error as { code?: string; message?: string };
    console.error(`Account ${section} query failed`, {
      code: queryError.code,
      message: queryError.message,
    });
  });

  const profile = profileData as Profile | null;
  const orders = (ordersResult.error ? [] : (ordersResult.data ?? []))
    .filter((order) => isOrderStatus(order.status))
    .map((order) => order);
  const displayedOrders = orders.filter(({ status }) => {
    if (orderFilter === "all") return true;
    const closed = status === "delivered" || status === "cancelled";
    return orderFilter === "closed" ? closed : !closed;
  });
  const notifications = (notificationsResult.error
    ? []
    : (notificationsResult.data ?? [])) as AccountNotification[];
  const unreadNotifications = notifications.filter(
    (notification) => !notification.read_at,
  ).length;
  const savedAddresses = addressResult.error
    ? []
    : ((addressResult.data ?? []) as SavedAddress[]);
  const telegramVerified =
    Boolean(profile?.phone) &&
    (!profile?.email || isTelegramAuthEmail(profile.email));
  const visibleEmail = isTelegramAuthEmail(profile?.email)
    ? null
    : profile?.email;
  const contactPhone = profile?.contact_phone ?? profile?.phone ?? "";

  return (
    <div className="store-page" id="page-top">
      <StoreHeader />
      <main className="account-page" id="main-content" tabIndex={-1}>
        <section className="account-content" aria-labelledby="account-title">
      <div className="account-title-row">
        <div>
          <p className="account-eyebrow">Мій акаунт</p>
          <h1 id="account-title">
            {profile?.first_name ? `Вітаємо, ${profile.first_name}` : "Вітаємо"}
          </h1>
        </div>
        <div className="account-title-side">
          <span className="account-status">
            <ShieldCheck aria-hidden size={18} strokeWidth={1.8} />
            {telegramVerified
              ? "Telegram підтверджено"
              : visibleEmail
                ? "Email підтверджено"
                : "Акаунт підтверджено"}
          </span>
          <div className="account-header-actions">
            <Link
              aria-label={
                unreadNotifications
                  ? `Сповіщення: ${unreadNotifications} непрочитаних`
                  : "Сповіщення"
              }
              className="icon-button account-notification-link"
              href="#notifications"
              title="Сповіщення"
            >
              <Bell aria-hidden size={20} strokeWidth={1.8} />
              {unreadNotifications ? (
                <span aria-hidden className="account-notification-count">
                  {unreadNotifications > 99 ? "99+" : unreadNotifications}
                </span>
              ) : null}
            </Link>
            {profile?.role === "admin" ? (
              <form action={openAdmin}>
                <button
                  aria-label="Адмін-панель"
                  className="icon-button"
                  title="Адмін-панель"
                  type="submit"
                >
                  <LayoutDashboard aria-hidden size={20} strokeWidth={1.8} />
                </button>
              </form>
            ) : null}
            <form action={signOut}>
              <button
                aria-label="Вийти"
                className="icon-button"
                title="Вийти"
                type="submit"
              >
                <LogOut aria-hidden size={20} strokeWidth={1.8} />
              </button>
            </form>
          </div>
        </div>
      </div>

      <dl className="account-details">
        <div>
          <dt>Email</dt>
          <dd>{visibleEmail ?? "Не вказано"}</dd>
        </div>
        <div>
          <dt>Контактний телефон</dt>
          <dd>{contactPhone || "Не додано"}</dd>
        </div>
        <div>
          <dt>Замовлень</dt>
          <dd>{ordersResult.error ? "Недоступно" : ordersResult.count ?? orders.length}</dd>
        </div>
        <div>
          <dt>Персональна знижка</dt>
          <dd>
            {Number(profile?.discount_percent ?? 0) > 0
              ? `${Number(profile?.discount_percent)}%`
              : "Не призначено"}
          </dd>
        </div>
      </dl>

      <nav className="account-quick-links" aria-label="Швидкі дії">
        <Link href="/catalog">
          <ShoppingBag aria-hidden size={18} strokeWidth={1.8} />
          Каталог
        </Link>
        <Link href="/wishlist">
          <Heart aria-hidden size={18} strokeWidth={1.8} />
          Обране
        </Link>
        <Link href="/auth/forgot-password?next=%2Faccount">
          <KeyRound aria-hidden size={18} strokeWidth={1.8} />
          Змінити пароль
        </Link>
        <Link href="/wholesale">Для бізнесу</Link>
      </nav>

      {promotionsEnabled ? (
        <section aria-labelledby="account-promo-title" className="account-profile-section" id="account-promotions">
          <div className="account-section-heading">
            <h2 id="account-promo-title">Промокоди</h2>
            <p>Активуйте код один раз. Під час оформлення застосуємо найвигіднішу доступну знижку на товари.</p>
          </div>
          <div className="profile-settings">
            <AccountPromotionForm />
            <div className="profile-card">
              <h3>Активні промокоди</h3>
              {claimedPromotions.error ? <p>Не вдалося завантажити промокоди. Оновіть сторінку, щоб перевірити.</p> :
                claimedPromotions.data?.length ? (
                  <ul>
                    {claimedPromotions.data.map(({ label, percent, ends_at }, index) => (
                      <li key={`${label}-${percent}-${ends_at}-${index}`}>
                        <strong>{label}: −{percent}%</strong>{" · "}
                        {ends_at ? `до ${promotionDateFormatter.format(new Date(Date.parse(ends_at) - 1))} включно (UTC)` : "без кінцевої дати"}
                      </li>
                    ))}
                  </ul>
                ) : <p>У вас ще немає активних промокодів.</p>}
            </div>
          </div>
        </section>
      ) : null}
      <AccountLoyalty supabase={supabase} userId={userId} />

      <section
        className="account-profile-section"
        aria-labelledby="profile-title"
      >
        <div className="account-section-heading">
          <h2 id="profile-title">Особисті дані</h2>
          <p>Вони будуть використані для оформлення замовлень.</p>
        </div>
        <ProfileForm
          avatarUrl={profile?.avatar_url ?? null}
          contactPhone={contactPhone}
          email={visibleEmail ?? null}
          firstName={profile?.first_name ?? ""}
          lastName={profile?.last_name ?? ""}
          verifiedPhone={profile?.phone ?? null}
        />
      </section>

      <section
        className="account-address-section"
        aria-labelledby="address-title"
      >
        <div className="account-section-heading">
          <h2 id="address-title">Збережена доставка</h2>
          <p>Основні дані для швидкого повторного замовлення.</p>
        </div>
        {savedAddresses.length ? (
          <div className="account-address-list">
            {savedAddresses.map((savedAddress) => (
              <div className="account-address-details" key={savedAddress.id}>
                <span className="account-address-icon">
                  <MapPin aria-hidden size={20} strokeWidth={1.7} />
                </span>
                <div>
                  <strong>
                    {savedAddress.label}
                    {savedAddress.is_default ? " · Основна" : ""}
                  </strong>
                  <p>
                    {savedAddress.first_name} {savedAddress.last_name} ·{" "}
                    {savedAddress.phone}
                  </p>
                  <p>
                    {deliveryMethodLabels[savedAddress.delivery_method]} ·{" "}
                    {savedAddress.city}, {savedAddress.delivery_details}
                  </p>
                </div>
                <DeleteAddressButton addressId={savedAddress.id} />
              </div>
            ))}
          </div>
        ) : addressResult.error ? (
          <div className="account-address-empty account-section-error">
            <MapPin aria-hidden size={25} strokeWidth={1.5} />
            <p>Не вдалося завантажити збережену доставку.</p>
            <Link href="/account">Повторити</Link>
          </div>
        ) : (
          <div className="account-address-empty">
            <MapPin aria-hidden size={25} strokeWidth={1.5} />
            <p>Дані доставки збережуться після оформлення замовлення.</p>
          </div>
        )}
      </section>

      <section
        className="account-notifications-section"
        id="notifications"
        aria-labelledby="notifications-title"
      >
        <div className="account-section-heading">
          <h2 id="notifications-title">Сповіщення</h2>
          <p>Оновлення щодо замовлень і наявності товарів.</p>
          {unreadNotifications ? (
            <form action={markAllNotificationsRead}>
              <button className="account-mark-all-button" type="submit">
                <CheckCheck aria-hidden size={16} strokeWidth={1.8} />
                Позначити всі прочитаними
              </button>
            </form>
          ) : null}
        </div>
        <div className="account-notifications-list">
          {notificationsResult.error ? (
            <div className="account-notifications-empty account-section-error">
              <BellOff aria-hidden size={25} strokeWidth={1.5} />
              <p>Не вдалося завантажити сповіщення.</p>
              <Link href="/account#notifications">Повторити</Link>
            </div>
          ) : notifications.length ? (
            notifications.map((notification) => {
              const target = notificationTarget(notification);
              return (
              <article
                className={`account-notification-row${
                  notification.read_at ? "" : " is-unread"
                }`}
                key={notification.id}
              >
                <span className="account-notification-icon">
                  <Bell aria-hidden size={17} strokeWidth={1.8} />
                </span>
                <div className="account-notification-copy">
                  <strong>{notification.title}</strong>
                  <p>{notification.body}</p>
                  <time dateTime={notification.created_at}>
                    {notificationDateFormatter.format(
                      new Date(notification.created_at),
                    )}
                  </time>
                </div>
                <div className="account-notification-actions">
                  {target ? (
                    <Link
                      className="admin-row-button"
                      href={target.href}
                      title={target.label}
                    >
                      <ArrowUpRight
                        aria-hidden
                        size={17}
                        strokeWidth={1.8}
                      />
                      <span className="sr-only">{target.label}</span>
                    </Link>
                  ) : null}
                  {!notification.read_at ? (
                    <form action={markNotificationRead}>
                      <input
                        name="notificationId"
                        type="hidden"
                        value={notification.id}
                      />
                      <button
                        aria-label="Позначити сповіщення прочитаним"
                        className="admin-row-button"
                        title="Позначити прочитаним"
                        type="submit"
                      >
                        <Check aria-hidden size={17} strokeWidth={1.8} />
                      </button>
                    </form>
                  ) : null}
                </div>
              </article>
              );
            })
          ) : (
            <div className="account-notifications-empty">
              <BellOff aria-hidden size={25} strokeWidth={1.5} />
              <p>Нових сповіщень поки немає.</p>
            </div>
          )}
        </div>
      </section>

      <section
        className="account-orders-section"
        id="orders"
        aria-labelledby="orders-title"
      >
        <div className="account-section-heading">
          <h2 id="orders-title">Мої замовлення</h2>
          <p>До 20 останніх замовлень та їх поточний статус.</p>
        </div>
        {orders.length ? (
          <nav className="account-order-filters" aria-label="Фільтри історії замовлень">
            {orderHistoryFilters.map(({ value, label }) => (
              <Link
                aria-current={value === orderFilter ? "true" : undefined}
                href={value === "all" ? "/account#orders" : `/account?orders=${value}#orders`}
                key={value}
              >
                {label}
              </Link>
            ))}
          </nav>
        ) : null}
        <div className="account-orders-list">
          {ordersResult.error ? (
            <div className="account-orders-empty account-section-error">
              <PackageOpen aria-hidden size={26} strokeWidth={1.5} />
              <p>Не вдалося завантажити історію замовлень.</p>
              <Link href="/account#orders">Повторити</Link>
            </div>
          ) : displayedOrders.length ? (
            displayedOrders.map((order) => (
              <article className="account-order-row" key={order.id}>
                <div>
                  <strong>Замовлення №{order.order_number}</strong>
                  <span>
                    {dateFormatter.format(new Date(order.created_at))} ·{" "}
                    {order.items?.length ?? 0} позицій
                  </span>
                  {order.items?.length ? (
                    <small className="account-order-products">
                      {order.items
                        .slice(0, 2)
                        .map((item) => `${item.product_name} × ${item.quantity}`)
                        .join(", ")}
                      {order.items.length > 2
                        ? ` та ще ${order.items.length - 2}`
                        : ""}
                    </small>
                  ) : null}
                </div>
                <div className="account-order-price">
                  <strong>{priceFormatter.format(order.total)}</strong>
                  {order.discount_amount > 0 ? (
                    <span>
                      Заощаджено{" "}
                      {priceFormatter.format(order.discount_amount)}
                    </span>
                  ) : null}
                </div>
                <span
                  className={`account-order-status account-order-status-${order.status}`}
                >
                  {orderStatusLabels[order.status]}
                </span>
                <Link
                  className="admin-row-button"
                  href={`/orders/${order.id}`}
                  title={`Відкрити замовлення №${order.order_number}`}
                >
                  <ArrowUpRight aria-hidden size={17} strokeWidth={1.8} />
                  <span className="sr-only">
                    Відкрити замовлення №{order.order_number}
                  </span>
                </Link>
              </article>
            ))
          ) : orders.length ? (
            <div className="account-orders-empty">
              <p>Немає замовлень у цій групі.</p>
              <Link href="/account#orders">Показати всі замовлення</Link>
            </div>
          ) : (
            <div className="account-orders-empty">
              <PackageOpen aria-hidden size={26} strokeWidth={1.5} />
              <p>Ви ще не робили замовлень.</p>
              <Link href="/catalog">Перейти до каталогу</Link>
            </div>
          )}
        </div>
      </section>
        </section>
      </main>
      <StoreFooter />
    </div>
  );
}
