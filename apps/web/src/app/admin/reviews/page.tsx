import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";

import { getAdminContext } from "../../../lib/auth/admin";
import { communityClient, getCommunityFlags } from "../../../lib/community/data";
import { AdminNavigation } from "../admin-navigation";
import { ModerationForm } from "./moderation-form";
import styles from "./reviews.module.css";

export const metadata: Metadata = { title: "Модерація відгуків - DreamShop", robots: { index: false, follow: false } };

const statuses = [ { key: "pending", label: "На модерації" }, { key: "published", label: "Опубліковані" }, { key: "rejected", label: "Приховані" } ] as const;

export default async function AdminReviews({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const { isAdmin, supabase, userId } = await getAdminContext();
  if (!userId) redirect("/auth");
  if (!isAdmin) redirect("/account");

  const flags = await getCommunityFlags();
  const { status, page } = await searchParams;
  const filter = statuses.find((item) => item.key === status) ?? statuses[0];
  const pageNumber = Math.min(1000, Math.max(1, Math.floor(Number(page) || 1)));
  const offset = (pageNumber - 1) * 30;
  const result = flags.reviews ? await communityClient(supabase).from("product_reviews")
    .select("id,product_id,rating,body,has_photo,moderation_status,created_at", { count: "exact" })
    .eq("moderation_status", filter.key).order("created_at").order("id").range(offset, offset + 29) : null;

  return <main className={styles.layout}>
    <AdminNavigation active="catalog" />
    <header className="admin-page-heading"><div><p>Спільнота</p><h1>Модерація відгуків</h1></div><Link href="/admin">До адміністрації</Link></header>
    {!flags.reviews ? <p>Відгуки вимкнено. Увімкніть їх після перевірки налаштувань даних.</p> : <>
      <nav className={styles.filters} aria-label="Статус відгуку">{statuses.map(({ key, label }) =>
        <Link key={key} aria-current={key === filter.key ? "page" : undefined} href={`/admin/reviews?status=${key}`}>{label}</Link>)}</nav>
      {result?.error ? <p role="alert">Не вдалося завантажити відгуки.</p> : result?.data?.length ?
        <ul className={styles.list}>{result.data.map((review) => <li key={review.id}>
          <div><strong>Оцінка: {review.rating} з 5</strong> · <Link href={`/admin/products/${review.product_id}`}>Картка товару</Link></div>
          <p>{review.body}</p>
          {flags.photos && review.has_photo ? <Image src={`/api/review-photo/${review.id}`} alt="Фото, подане на модерацію" width={256} height={192} unoptimized /> : null}
          <ModerationForm id={review.id} previous={review.moderation_status} hasPhoto={review.has_photo} />
        </li>)}</ul> : <p>Тут поки немає відгуків.</p>}
      <nav className={styles.filters} aria-label="Сторінки відгуків">
        {pageNumber > 1 ? <Link href={`/admin/reviews?status=${filter.key}&page=${pageNumber - 1}`}>Попередня</Link> : null}
        {(result?.count ?? 0) > offset + 30 && pageNumber < 1000 ? <Link href={`/admin/reviews?status=${filter.key}&page=${pageNumber + 1}`}>Наступна</Link> : null}
      </nav>
    </>}
  </main>;
}
