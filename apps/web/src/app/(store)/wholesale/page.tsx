import type { Metadata } from "next";
import Link from "next/link";
import { storefrontMetadata } from "../../../lib/storefront-metadata";
import styles from "../../../components/storefront/editorial.module.css";
import { getAdminContext } from "../../../lib/auth/admin";
import { businessApplicationStatuses, businessDate } from "../../../lib/business/application";
import businessStyles from "../../../lib/business/business.module.css";
import { BusinessApplicationForm } from "./application-form";

export const metadata: Metadata = storefrontMetadata({
  path: "/wholesale",
  title: "Співпраця для бізнесу",
  description: "Розкажіть DreamShop про свій заклад і подайте заявку на постійну бізнес-знижку.",
});

export default async function WholesalePage() {
  const { isAdmin, userId, supabase } = await getAdminContext();
  const current = userId && !isAdmin ? await supabase.from("business_applications")
    .select("id, venue_name, status, discount_percent, reviewer_note, created_at")
    .eq("user_id", userId).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle() : null;

  return (
    <main className={`store-main ${styles.editorial}`}>
      <header className={`catalog-heading ${styles.intro}`}>
        <p>DreamShop для бізнесу</p>
        <h1>Співпраця для бізнесу</h1>
        <span>Розкажіть про свій заклад і що плануєте замовляти. Якщо схвалимо заявку, постійна знижка діятиме у вашому акаунті.</span>
      </header>

      <section id="business-application" className={styles.tradeRequest} aria-labelledby="business-application-title">
        <div>
          <p className={styles.kicker}>Співпраця з DreamShop</p>
          <h2 id="business-application-title">Заявка для бізнесу</h2>
          <ol className={businessStyles.instructions}>
            <li><strong>Увійдіть в акаунт.</strong> До нього буде прив’язана заявка й знижка.</li>
            <li><strong>Заповніть анкету.</strong> Вкажіть назву, адресу й контакти. Опишіть, що продаєте, хто ваші клієнти та які товари й обсяги вам потрібні.</li>
            <li><strong>Перевірте рішення тут.</strong> Якщо схвалимо заявку, покажемо ваш відсоток. Знижка діятиме автоматично під час оформлення.</li>
          </ol>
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
