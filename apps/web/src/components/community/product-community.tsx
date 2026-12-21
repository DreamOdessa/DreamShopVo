import Image from "next/image";
import Link from "next/link";
import { cache } from "react";
import { deliveredPurchase, getCommunityAccount, getCommunityFlags, publicReviews } from "../../lib/community/data";
import { RestockForm, ReviewForm, WithdrawReview } from "./forms";
import styles from "./community.module.css";

const account = cache(getCommunityAccount);
const dates = new Intl.DateTimeFormat("uk-UA", { dateStyle: "medium", timeZone: "Europe/Kyiv" });
const status = { pending: "На модерації", published: "Опубліковано", rejected: "Не опубліковано" };
type Props = { productId: string; productSlug: string; inStock: boolean };

export async function ProductCommunity({ productId, productSlug, inStock }: Props) {
  const flags = await getCommunityFlags();
  if (!flags.reviews && (!flags.restock || inStock)) return null;
  const product = { productId, productSlug };
  const { client, userId } = await account();
  const login = `/auth?next=${encodeURIComponent(`/product/${encodeURIComponent(productSlug)}`)}`;
  const [reviews, own, purchase, subscription] = await Promise.all([
    flags.reviews ? publicReviews(productId) : null,
    flags.reviews && userId ? client.rpc("my_product_review", { p_product_id: productId }) : null,
    flags.reviews && userId ? deliveredPurchase(client, userId, productId) : null,
    flags.restock && !inStock && userId
      ? client.from("product_restock_subscriptions").select("product_id").eq("product_id", productId).maybeSingle() : null,
  ]);
  const ownReview = own?.data?.[0];

  return <div className={styles.wrap}>
    {flags.restock && !inStock ? <section className={styles.panel} aria-labelledby="restock-title">
      <h2 id="restock-title">Товар закінчився?</h2>
      <p>Одне сповіщення в особистому кабінеті, коли товар знову буде в наявності.</p>
      {!userId ? <Link href={login}>Увійти для нагадування</Link> : subscription?.error
        ? <p role="alert">Не вдалося перевірити нагадування.</p>
        : <RestockForm product={product} subscribed={Boolean(subscription?.data)} />}
    </section> : null}
    {flags.reviews ? <section className={styles.panel} aria-labelledby="product-reviews-title">
      <h2 id="product-reviews-title">Відгуки покупців</h2>
      {reviews?.error ? <p role="alert">Не вдалося завантажити відгуки.</p>
        : reviews?.data?.length ? <ul className={styles.reviews}>
          {reviews.data.map((review) => <li key={review.id}>
            <div className={styles.meta}><strong>Оцінка: {review.rating} з 5</strong>
              <time dateTime={review.created_at}>{dates.format(new Date(review.created_at))}</time></div>
            <p className={styles.reviewText}>{review.body}</p>
            {flags.photos && review.has_photo ?
              <Image src={`/api/review-photo/${review.id}`} alt="Фото товару від покупця" width={192} height={150} unoptimized /> : null}
          </li>)}
        </ul> : <p>Поки немає опублікованих відгуків.</p>}
      {!userId ? <Link href={login}>Увійти, щоб залишити відгук</Link>
        : own?.error ? <p role="alert">Не вдалося завантажити ваш відгук.</p>
        : ownReview ? <><p>Ваш відгук: {status[ownReview.moderation_status]}.</p><WithdrawReview product={product} hasPhoto={ownReview.has_photo} /></>
        : purchase?.error ? <p role="alert">Не вдалося перевірити право залишити відгук.</p>
        : purchase?.data?.length ? <ReviewForm product={product} photos={flags.photos} />
        : <p>Відгук можна залишити після доставки цього товару.</p>}
    </section> : null}
  </div>;
}
