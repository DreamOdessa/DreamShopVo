import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function StoreNotFound() {
  return (
    <main className="store-main">
      <section className="catalog-empty catalog-error" aria-labelledby="store-not-found-title">
        <h1 id="store-not-found-title">Сторінку не знайдено</h1>
        <p>Товар або категорія більше недоступні. У каталозі є інші смаки, які можна замовити.</p>
        <Link className="store-primary-action" href="/catalog">
          <ArrowLeft aria-hidden size={18} strokeWidth={1.8} />
          До каталогу
        </Link>
      </section>
    </main>
  );
}
