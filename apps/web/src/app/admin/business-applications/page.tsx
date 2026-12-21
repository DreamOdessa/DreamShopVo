import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminContext } from "../../../lib/auth/admin";
import {
  businessApplicationFields,
  businessApplicationId,
  businessApplicationStatuses,
  businessDate,
} from "../../../lib/business/application";
import styles from "../../../lib/business/business.module.css";
import { AdminNavigation } from "../admin-navigation";
import { BusinessModerationForm } from "./moderation-form";

export const metadata: Metadata = {
  title: "Бізнес-заявки - DreamShop",
  robots: { index: false, follow: false },
};

const perPage = 25;
const applicationColumns = "id, application_number, venue_name, venue_type, address, city, audience, contact_name, contact_email, contact_phone, website, notes, status, discount_percent, reviewer_note, created_at, reviewed_at, notification_status";
const deliveryLabels: Record<string, string> = {
  pending: "Очікує надсилання",
  sending: "Надсилається",
  sent: "Надіслано в Telegram",
  failed: "Не вдалося надіслати",
};

export default async function AdminBusinessApplications({ searchParams }: {
  searchParams: Promise<{ status?: string; page?: string; application?: string }>;
}) {
  const [{ isAdmin, userId, supabase }, params] = await Promise.all([getAdminContext(), searchParams]);
  if (!userId) redirect("/auth?next=%2Fadmin%2Fbusiness-applications");
  if (!isAdmin) redirect("/account");

  const filter = businessApplicationStatuses.find(({ key }) => key === params.status) ?? businessApplicationStatuses[0];
  const focusId = typeof params.application === "string" && businessApplicationId.test(params.application) ? params.application : null;
  const pageNumber = Math.min(1000, Math.max(1, Math.floor(Number(params.page) || 1)));
  const offset = (pageNumber - 1) * perPage;
  const query = supabase.from("business_applications").select(applicationColumns, { count: "exact" });
  const result = focusId ? await query.eq("id", focusId) : await query
    .eq("status", filter.key)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + perPage - 1);

  return <main className={styles.layout}>
    <AdminNavigation active="customers" />
    <header className="admin-page-heading">
      <div>
        <p>Співпраця</p>
        <h1>Бізнес-заявки</h1>
      </div>
      <Link href="/admin/customers">До клієнтів</Link>
    </header>
    <nav className={styles.filters} aria-label="Статус бізнес-заявок">
      {businessApplicationStatuses.map(({ key, label }) => <Link
        key={key}
        aria-current={!focusId && filter.key === key ? "page" : undefined}
        href={`/admin/business-applications?status=${key}`}
      >{label}</Link>)}
    </nav>
    {result.error ? <p role="alert">Не вдалося завантажити заявки.</p> : result.data?.length ? (
      <ul className={styles.requests}>
        {result.data.map((application) => <li className={styles.request} key={application.id}>
          <h2>{application.venue_name}</h2>
          <p>№{application.application_number} · {businessDate.format(new Date(application.created_at))} · {businessApplicationStatuses.find(({ key }) => key === application.status)?.label}</p>
          <dl className={styles.details}>
            {businessApplicationFields.filter(({ key }) => key !== "venue_name").map(({ key, label }) => {
              const value = application[key as keyof typeof application];
              return typeof value === "string" && value ? <div key={key}><dt>{label}</dt><dd>{value}</dd></div> : null;
            })}
            <div><dt>Telegram</dt><dd>{deliveryLabels[application.notification_status] ?? "Стан невідомий"}</dd></div>
            {application.discount_percent ? <div><dt>Постійна знижка</dt><dd>{application.discount_percent}%</dd></div> : null}
            {application.reviewer_note ? <div><dt>Коментар</dt><dd>{application.reviewer_note}</dd></div> : null}
            {application.reviewed_at ? <div><dt>Дата рішення</dt><dd>{businessDate.format(new Date(application.reviewed_at))}</dd></div> : null}
          </dl>
          {application.status === "pending" ? <BusinessModerationForm id={application.id} /> : null}
        </li>)}
      </ul>
    ) : <p role="status">{focusId ? "Заявку не знайдено." : "Заявок із цим статусом немає."}</p>}
    {!focusId ? <nav className={styles.filters} aria-label="Сторінки бізнес-заявок">
      {pageNumber > 1 ? <Link href={`?status=${filter.key}&page=${pageNumber - 1}`}>Попередня</Link> : null}
      {(result.count ?? 0) > offset + perPage && pageNumber < 1000 ? <Link href={`?status=${filter.key}&page=${pageNumber + 1}`}>Наступна</Link> : null}
    </nav> : null}
  </main>;
}
