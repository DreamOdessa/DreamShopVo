import { ArrowDown, ArrowRight, Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Fragment, Suspense, type ReactNode } from "react";

import { getStorefrontHomeCatalog } from "../../lib/catalog";
import { getHomeAppearance } from "../../lib/home-appearance";
import type { HomeAppearance, HomeSection } from "../../lib/home-appearance-model";

import { CatalogSearchInput } from "./catalog-search-input";
import { HomeAnchorTarget } from "./home-anchor-target";
import { OrangeCategoryShowcase } from "./orange-category-showcase";
import { ProductCard } from "./product-card";
import styles from "./shop-journey.module.css";

function loadHomeCatalog() {
  return Promise.allSettled([getStorefrontHomeCatalog()] as const);
}

export async function StoreHome() {
  const catalog = loadHomeCatalog();
  const appearance = await getHomeAppearance();
  return (
    <main className="store-home">
      <section className="store-home-hero" aria-labelledby="store-home-title">
        <div className="store-home-hero-content">
          <div className="store-home-emblem">
            {/* Match the emblem widths in storefront.css to pick the right image source. */}
            <Image
              alt="DreamShop"
              className="store-home-hero-logo"
              height={945}
              preload
              sizes="(max-width: 760px) min(84vw, 530px, 67svh), min(600px, 55vw, 69svh)"
              src="/logo.png"
              width={1483}
            />
          </div>
          <div className="store-home-hero-copy">
            <p className="store-home-eyebrow">{appearance.eyebrow}</p>
            <h1 id="store-home-title">
              {appearance.title}
            </h1>
            <p className="store-home-hero-description">
              {appearance.description}
            </p>
            <Link className="store-home-primary-action" href="/catalog">
              До каталогу
              <ArrowRight aria-hidden size={18} />
            </Link>
            {!appearance.hidden.includes("popular") ? (
              <a className={styles.heroSecondary} href="#home-products">
                Популярні товари <ArrowDown aria-hidden size={16} />
              </a>
            ) : null}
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
        <StoreHomeCatalog appearance={appearance} catalog={catalog} />
      </Suspense>
    </main>
  );
}

async function StoreHomeCatalog({ appearance, catalog }: {
  appearance: HomeAppearance;
  catalog: ReturnType<typeof loadHomeCatalog>;
}) {
  const [home] = await catalog;
  if (home.status === "rejected") {
    console.error("DreamShop homepage catalog unavailable", home.reason);
    return (
      <HomeAnchorTarget className="store-home-section store-home-catalog-loading" id="home-products">
        <p>Не вдалося завантажити добірку товарів.</p>
        <a href="/">Спробувати ще раз</a>
      </HomeAnchorTarget>
    );
  }
  const { catalogCategories: categories, popularProducts, showcaseCategories } = home.value;
  const sections: Record<HomeSection, ReactNode> = {
    quick: <section className={`store-home-section ${styles.quickCatalog}`} aria-labelledby="quick-catalog-title">
        <div>
          <h2 id="quick-catalog-title">Знайдіть свій смак</h2>
          <p>Оберіть категорію або знайдіть товар за назвою.</p>
        </div>
        <form action="/catalog" role="search" aria-label="Пошук на головній" className={styles.quickSearch}>
          <label htmlFor="home-catalog-query" className="sr-only">Назва товару</label>
          <CatalogSearchInput id="home-catalog-query" placeholder="Наприклад, манго" />
          <button type="submit" aria-label="Шукати в каталозі"><Search aria-hidden size={20} /></button>
        </form>
        {categories.length > 0 ? (
          <nav aria-label="Швидкий вибір категорії" className={styles.categoryLinks}>
            {categories.map(({ id, name, slug }) => (
              <Link href={`/catalog/${encodeURIComponent(slug)}`} key={id}>{name}</Link>
            ))}
          </nav>
        ) : null}
      </section>,
    showcase: showcaseCategories.length ? (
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
      ),
    popular: <HomeAnchorTarget className="store-home-products" id="home-products" tabIndex={-1} aria-labelledby="home-products-heading">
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
      </HomeAnchorTarget>,
    announcement: appearance.announcement ? (
      <section className={`store-home-section ${styles.homeAnnouncement}`} aria-labelledby="home-announcement">
        <h2 id="home-announcement">Оголошення магазину</h2>
        <p>{appearance.announcement}</p>
        {appearance.announcementLink ? <Link href={appearance.announcementLink}>Докладніше <ArrowRight aria-hidden size={16} /></Link> : null}
      </section>
    ) : null,
  };
  return appearance.order
    .filter((key) => key === "announcement" || !appearance.hidden.includes(key))
    .map((key) => <Fragment key={key}>{sections[key]}</Fragment>);
}
