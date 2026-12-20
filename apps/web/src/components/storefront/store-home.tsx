import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

import { getStorefrontHomeCatalog } from "../../lib/catalog";

import { OrangeCategoryShowcase } from "./orange-category-showcase";
import { ProductCard } from "./product-card";

export function StoreHome() {
  return (
    <main className="store-home">
      <section className="store-home-hero" aria-labelledby="store-home-title">
        <div className="store-home-hero-content">
          <div className="store-home-emblem">
            <Image
              alt="DreamShop"
              className="store-home-hero-logo"
              height={945}
              preload
              sizes="(max-width: 520px) 84vw, (max-width: 900px) 56vw, 600px"
              src="/logo.png"
              width={1483}
            />
          </div>
          <div className="store-home-hero-copy">
            <p className="store-home-eyebrow">DreamShop · Одеса</p>
            <h1 id="store-home-title">
              Фруктові чипси та прикраси для коктейлів
            </h1>
            <p className="store-home-hero-description">
              Натуральні продукти для перекусів, напоїв і гарної подачі.
            </p>
            <Link className="store-home-primary-action" href="/catalog">
              До каталогу
              <ArrowRight aria-hidden size={18} />
            </Link>
          </div>
        </div>
      </section>
      <Suspense
        fallback={
          <div className="store-home-catalog-loading" role="status">
            Завантажуємо добірку товарів…
          </div>
        }
      >
        <StoreHomeCatalog />
      </Suspense>
    </main>
  );
}

async function StoreHomeCatalog() {
  let homeCatalog: Awaited<ReturnType<typeof getStorefrontHomeCatalog>>;
  try {
    homeCatalog = await getStorefrontHomeCatalog();
  } catch (error) {
    console.error("DreamShop homepage catalog unavailable", error);
    return (
      <section className="store-home-section store-home-catalog-loading">
        <p>Не вдалося завантажити добірку товарів.</p>
        <a href="/">Спробувати ще раз</a>
      </section>
    );
  }
  const { popularProducts, showcaseCategories } = homeCatalog;
  return (
    <>
      {showcaseCategories.length ? (
        <OrangeCategoryShowcase
          categories={showcaseCategories.map(({ category, products }) => ({
            ...category,
            href: `/catalog/${encodeURIComponent(category.slug)}`,
            products: products.map(({ id, images }) => ({ id, images })),
          }))}
        />
      ) : (
        <section className="store-home-showcase" id="home-categories">
          <p className="store-home-empty">Категорії незабаром з&apos;являться.</p>
        </section>
      )}

      <section className="store-home-products" id="home-products" tabIndex={-1} aria-labelledby="home-products-heading">
        <div className="store-home-section">
          <div className="store-home-section-heading">
            <div>
              <p>Вибір DreamShop</p>
              <h2 id="home-products-heading">Популярні товари</h2>
            </div>
            <Link href="/catalog">
              Дивитися всі
              <ArrowRight aria-hidden size={17} />
            </Link>
          </div>
          {popularProducts.length ? (
            <div className="product-card-grid">
              {popularProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  returnPath="/"
                  wishlisted={false}
                />
              ))}
            </div>
          ) : (
            <p className="store-home-empty">Товари незабаром з&apos;являться.</p>
          )}
        </div>
      </section>
    </>
  );
}
