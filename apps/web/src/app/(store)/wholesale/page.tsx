import type { Metadata } from "next";
import Link from "next/link";
import { Coffee, GlassWater, Package } from "lucide-react";

import { getCatalogCategories } from "../../../lib/catalog";
import { storefrontMetadata } from "../../../lib/storefront-metadata";
import styles from "../../../components/storefront/editorial.module.css";
import { getAdminContext } from "../../../lib/auth/admin";
import { businessApplicationStatuses, businessDate } from "../../../lib/business/application";
import businessStyles from "../../../lib/business/business.module.css";
import { BusinessApplicationForm } from "./application-form";

export const metadata: Metadata = storefrontMetadata({
  path: "/wholesale",
  title: "Для барів, ресторанів та опту",
  description: "Асортимент DreamShop для закладів і оптових покупців. Подайте заявку на постійну знижку для вашого закладу.",
});

const audiences = [
  {
    title: "Бари",
    icon: GlassWater,
    summary: "Сиропи для різних смакових основ та прикраси для подачі напоїв.",
    categories: [["syropy", "syrups"], ["dlia-kokteiliv", "cocktail-garnish"]],
  },
  {
    title: "Ресторани й кав’ярні",
    icon: Coffee,
    summary: "Фруктові чипси для десертів, напоїв і подачі на тарілці.",
    categories: [["chips", "fruit-chips"]],
  },
  {
    title: "Оптові покупці",
    icon: Package,
    summary: "Підберіть позиції з каталогу і складіть список потрібних обсягів.",
    categories: [],
  },
];

export default async function WholesalePage() {
  const [categories, { isAdmin, userId, supabase }] = await Promise.all([
    getCatalogCategories().catch(() => []),
    getAdminContext(),
  ]);
  const current = userId && !isAdmin ? await supabase.from("business_applications")
    .select("id, venue_name, status, discount_percent, reviewer_note, created_at")
    .eq("user_id", userId).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle() : null;

  return (
    <main className={`store-main ${styles.editorial}`}>
      <header className={`catalog-heading ${styles.intro}`}>
        <p>DreamShop для бізнесу</p>
        <h1>Для барів, ресторанів та опту</h1>
        <span>Розкажіть про свій заклад. Після схвалення постійна знижка діятиме на товари у вашому акаунті.</span>
      </header>

      <div className={styles.audienceGrid}>
        {audiences.map(({ title, summary, icon: Icon, categories: groups }) => {
          const matches = groups.flatMap((slugs) => {
            const category = slugs.flatMap((slug) => categories.filter((entry) => entry.slug === slug))[0];
            return category ? [category] : [];
          });
          return (
            <section className={styles.audienceCard} key={title}>
              <Icon aria-hidden="true" size={28} strokeWidth={1.5} />
              <h2>{title}</h2>
              <p>{summary}</p>
              <div className={styles.audienceLinks}>
                {matches.length ? matches.map((category) => (
                  <Link href={`/catalog/${encodeURIComponent(category.slug)}?available=1`} key={category.id}>{category.name}</Link>
                )) : (
                  <Link href="/catalog">Переглянути каталог</Link>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <section id="business-application" className={styles.tradeRequest} aria-labelledby="business-application-title">
        <div>
          <p className={styles.kicker}>Співпраця з DreamShop</p>
          <h2 id="business-application-title">Заявка для бізнесу</h2>
          <p>Команда розгляне інформацію про заклад. Якщо заявку схвалять, відсоток знижки з’явиться тут, а знижка застосовуватиметься автоматично під час оформлення.</p>
          <Link href="/recipes">Переглянути ідеї подачі</Link>
        </div>
        <div className={businessStyles.panel}>
          {!userId ? (
            <>
              <h3>Увійдіть, щоб подати заявку</h3>
              <p>Заявка та знижка прив’язуються до вашого акаунта.</p>
              <Link className={businessStyles.primary} href="/auth?next=%2Fwholesale">Увійти до акаунта</Link>
            </>
          ) : isAdmin ? (
            <>
              <h3>Перегляньте заявки в адмінпанелі</h3>
              <Link className={businessStyles.primary} href="/admin/business-applications">До бізнес-заявок</Link>
            </>
          ) : current?.error ? (
            <p role="alert">Не вдалося перевірити стан заявки. Оновіть сторінку й спробуйте ще раз.</p>
          ) : (
            <>
              {current?.data ? <div className={businessStyles.status} role="status">
                <h3>{current.data.venue_name}</h3>
                <p><strong>{businessApplicationStatuses.find(({ key }) => key === current.data?.status)?.label}</strong> · {businessDate.format(new Date(current.data.created_at))}</p>
                {current.data.status === "approved" ? <p>Постійна бізнес-знижка: <strong>{current.data.discount_percent}%</strong>. Під час оформлення застосовується більша з доступних знижок. Знижки не додаються.</p> : null}
                {current.data.reviewer_note ? <p>{current.data.reviewer_note}</p> : null}
              </div> : null}
              {!current?.data || current.data.status === "rejected" ? <BusinessApplicationForm /> : null}
            </>
          )}
        </div>
      </section>
    </main>
  );
}
