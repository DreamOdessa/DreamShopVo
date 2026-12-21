import { storePromotionsEnabled } from "../../lib/store-promotions";
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  FolderTree,
  PackageOpen,
  Pencil,
  Plus,
} from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getAdminContext } from "../../lib/auth/admin";
import { publicMediaUrl } from "../../lib/media-url";

import { AdminProductBulkForm, QuickPriceForm } from "./admin-product-operations";
import { AdminNavigation } from "./admin-navigation";
import { CatalogFilters } from "./catalog-filters";
import { catalogEditorHref } from "./catalog-navigation";
import { CatalogReturnAnchor } from "./catalog-return-anchor";
import styles from "./catalog-workspace.module.css";
import { CategoryForm } from "./category-form";
import { ProductForm } from "./product-form";
import { ProductDeleteButton } from "./product-delete-button";
import { QuickStockForm } from "./quick-stock-form";

export const metadata: Metadata = {
  title: "Каталог - DreamShop Admin",
  robots: {
    index: false,
    follow: false,
  },
};

type CategoryRow = {
  id: string;
  is_active: boolean;
  name: string;
  slug: string;
  sort_order: number;
};

type ProductRow = {
  category: { name: string } | null;
  id: string;
  in_stock: boolean;
  is_active: boolean;
  name: string;
  price: number;
  slug: string;
  stock_quantity: number | null;
  media: Array<{ object_key: string; sort_order: number }>;
};

type ProductFilter = "active" | "all" | "inactive" | "low" | "out";
type ProductSort = "name" | "newest" | "price_high" | "price_low" | "stock";

type AdminPageProps = {
  searchParams: Promise<{
    category?: string;
    page?: string;
    q?: string;
    sort?: string;
    stock?: string;
  }>;
};

const priceFormatter = new Intl.NumberFormat("uk-UA", {
  currency: "UAH",
  maximumFractionDigits: 2,
  style: "currency",
});

const PAGE_SIZE = 20;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PRODUCT_FILTERS: Array<{ label: string; value: ProductFilter }> = [
  { label: "Усі", value: "all" },
  { label: "У продажу", value: "active" },
  { label: "Мало", value: "low" },
  { label: "Немає", value: "out" },
  { label: "Приховані", value: "inactive" },
];
const PRODUCT_SORTS: Array<{ label: string; value: ProductSort }> = [
  { label: "Спочатку нові", value: "newest" },
  { label: "За назвою", value: "name" },
  { label: "Найменший залишок", value: "stock" },
  { label: "Найдешевші", value: "price_low" },
  { label: "Найдорожчі", value: "price_high" },
];

function normalizedSearch(value?: string) {
  return (value ?? "")
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}\-\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

function pageFrom(value?: string) {
  const page = Number(value);

  return Number.isInteger(page) && page > 0 ? page : 1;
}

function productFilterFrom(value?: string): ProductFilter {
  return PRODUCT_FILTERS.some((filter) => filter.value === value)
    ? (value as ProductFilter)
    : "all";
}

function productSortFrom(value?: string): ProductSort {
  return PRODUCT_SORTS.some((sort) => sort.value === value)
    ? (value as ProductSort)
    : "newest";
}

function primaryMedia(product: ProductRow) {
  return product.media.reduce<(typeof product.media)[number] | null>(
    (selected, item) =>
      !selected || item.sort_order < selected.sort_order ? item : selected,
    null,
  );
}

function catalogHref({
  category,
  page,
  query,
  sort,
  stock,
}: {
  category: string | null;
  page?: number;
  query: string;
  sort: ProductSort;
  stock: ProductFilter;
}) {
  const params = new URLSearchParams();

  if (category) {
    params.set("category", category);
  }

  if (stock !== "all") {
    params.set("stock", stock);
  }

  if (sort !== "newest") {
    params.set("sort", sort);
  }

  if (query) {
    params.set("q", query);
  }

  if (page && page > 1) {
    params.set("page", String(page));
  }

  const search = params.toString();
  return `${search ? `/admin?${search}` : "/admin"}#products-title`;
}

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const { isAdmin, supabase, userId } = await getAdminContext();

  if (!userId) {
    redirect("/auth");
  }

  if (!isAdmin) {
    redirect("/account");
  }

  const params = await searchParams;
  const searchQuery = normalizedSearch(params.q);
  const activeFilter = productFilterFrom(params.stock);
  const activeCategory =
    params.category && UUID_PATTERN.test(params.category)
      ? params.category
      : null;
  const activeSort = productSortFrom(params.sort);
  const currentPage = pageFrom(params.page);
  const rangeStart = (currentPage - 1) * PAGE_SIZE;
  let productsQuery = supabase
    .from("products")
    .select(
      "id,name,slug,price,is_active,in_stock,stock_quantity,category:categories!products_category_id_fkey(name),media:product_media(object_key,sort_order)",
      { count: "exact" },
    );

  if (searchQuery) {
    productsQuery = productsQuery.or(
      `name.ilike.%${searchQuery}%,slug.ilike.%${searchQuery}%`,
    );
  }

  if (activeCategory) {
    productsQuery = productsQuery.eq("category_id", activeCategory);
  }

  if (activeFilter === "active") {
    productsQuery = productsQuery
      .eq("is_active", true)
      .eq("in_stock", true)
      .or("stock_quantity.is.null,stock_quantity.gt.0");
  } else if (activeFilter === "low") {
    productsQuery = productsQuery
      .eq("is_active", true)
      .eq("in_stock", true)
      .gte("stock_quantity", 1)
      .lte("stock_quantity", 5);
  } else if (activeFilter === "out") {
    productsQuery = productsQuery
      .eq("is_active", true)
      .or("stock_quantity.eq.0,in_stock.eq.false");
  } else if (activeFilter === "inactive") {
    productsQuery = productsQuery.eq("is_active", false);
  }

  if (activeSort === "name") {
    productsQuery = productsQuery.order("name");
  } else if (activeSort === "stock") {
    productsQuery = productsQuery
      .order("stock_quantity", { ascending: true, nullsFirst: false })
      .order("name");
  } else if (activeSort === "price_low") {
    productsQuery = productsQuery.order("price", { ascending: true });
  } else if (activeSort === "price_high") {
    productsQuery = productsQuery.order("price", { ascending: false });
  } else {
    productsQuery = productsQuery.order("created_at", { ascending: false });
  }

  productsQuery = productsQuery.range(
    rangeStart,
    rangeStart + PAGE_SIZE - 1,
  );

  const [categoriesResult, productsResult, productCountResult] =
    await Promise.all([
      supabase
        .from("categories")
        .select("id,name,slug,is_active,sort_order")
        .order("sort_order")
        .order("name"),
      productsQuery,
      supabase.from("products").select("id", { count: "exact", head: true }),
    ]);

  if (
    categoriesResult.error ||
    productsResult.error ||
    productCountResult.error
  ) {
    throw new Error("Unable to load the admin catalog.");
  }

  const categories = (categoriesResult.data ?? []) as CategoryRow[];
  const products = productsResult.data ?? [];
  const productMediaUrls = new Map(
    products.map((product) => {
      const media = primaryMedia(product);
      return [product.id, media ? publicMediaUrl(media.object_key) : null];
    }),
  );
  const filteredProductCount = productsResult.count ?? 0;
  const totalProductCount = productCountResult.count ?? 0;
  const pageCount = Math.max(1, Math.ceil(filteredProductCount / PAGE_SIZE));

  if ((!products.length && currentPage > 1) || currentPage > pageCount) {
    redirect(
      catalogHref({
        category: activeCategory,
        query: searchQuery,
        sort: activeSort,
        stock: activeFilter,
      }),
    );
  }

  const returnCatalog = catalogHref({
    category: activeCategory, query: searchQuery, sort: activeSort, stock: activeFilter, page: currentPage,
  });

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
          <strong>Каталог</strong>
        </div>
        <Link className="icon-button" href="/account" title="До акаунта">
          <ArrowLeft aria-hidden size={20} strokeWidth={1.8} />
          <span className="sr-only">До акаунта</span>
        </Link>
      </header>

      <div className="admin-layout">
        <AdminNavigation active="catalog" />

        <div className="admin-content">
          <CatalogReturnAnchor />
          <header className="admin-page-heading">
            <div>
              <p>Керування магазином</p>
              <h1>Каталог товарів</h1>
            </div>
            <dl className="admin-counts">
              <div>
                <dt>Категорій</dt>
                <dd>{categories.length}</dd>
              </div>
              <div>
                <dt>Товарів</dt>
                <dd>{totalProductCount}</dd>
              </div>
            </dl>
          </header>

          <div className={styles.catalogTools}>
            <details className={styles.creation}>
              <summary><Plus aria-hidden size={17} /> Додати товар</summary>
              <div className="admin-tool">
                <ProductForm categories={categories.map(({ id, name }) => ({ id, name }))} />
              </div>
            </details>
            <Link className={styles.categoryJump} href="#categories-title">До категорій</Link>
          </div>

          <section className="admin-section" aria-labelledby="products-title">
            <div className="admin-section-title">
              <PackageOpen aria-hidden size={21} strokeWidth={1.8} />
              <h2 id="products-title">Товари</h2>
              <span className={styles.total}>{filteredProductCount}</span>
            </div>
            <div className="admin-catalog-controls">
              <CatalogFilters
                categories={categories.map(({ id, name }) => ({
                  label: name,
                  value: id,
                }))}
                category={activeCategory ?? ""}
                query={searchQuery}
                sort={activeSort}
                sorts={PRODUCT_SORTS}
                stock={activeFilter}
              />

              <nav
                aria-label="Фільтр товарів"
                className="admin-order-filters admin-catalog-filters"
              >
                {PRODUCT_FILTERS.map((filter) => (
                  <Link
                    aria-current={
                      activeFilter === filter.value ? "page" : undefined
                    }
                    href={catalogHref({
                      category: activeCategory,
                      query: searchQuery,
                      sort: activeSort,
                      stock: filter.value,
                    })}
                    key={filter.value}
                  >
                    {filter.label}
                  </Link>
                ))}
              </nav>
            </div>
            <div className={styles.list}>
              <div className="admin-list admin-catalog-list" aria-label="Список товарів">
                {products.length ? <AdminProductBulkForm>
                  {products.map((product) => (
                    <div className={`admin-list-row admin-product-list-row ${styles.entry}`} id={`product-${product.id}`} key={product.id}>
                      <div className="admin-product-summary">
                        <label className="admin-product-select">
                          <input type="checkbox" form="admin-bulk-products" name="selectedProduct"
                            value={product.id} aria-label={`Вибрати ${product.name}`} />
                        </label>
                        <div className="admin-product-thumbnail">
                          {productMediaUrls.get(product.id) ? (
                            <Image
                              alt=""
                              fill
                              sizes="52px"
                              src={productMediaUrls.get(product.id)!}
                            />
                          ) : (
                            <PackageOpen aria-hidden size={20} strokeWidth={1.5} />
                          )}
                        </div>
                        <div>
                          <strong>{product.name}</strong>
                          <span>
                            {product.category?.name ?? "Без категорії"} ·{" "}
                            {priceFormatter.format(product.price)} ·{" "}
                            {product.stock_quantity === null
                              ? "без обліку залишку"
                              : `${product.stock_quantity} шт.`}
                          </span>
                        </div>
                      </div>
                      <div className={styles.productStates}>
                        <span className={product.is_active ? "admin-state admin-state-active" : "admin-state"}>
                          {product.is_active ? "Активний" : "Прихований"}
                        </span>
                        <span className={product.in_stock && product.stock_quantity !== 0
                          ? "admin-state admin-state-active" : "admin-state"}>
                          {product.in_stock && product.stock_quantity !== 0 ? "У наявності" : "Немає в наявності"}
                        </span>
                      </div>
                      <div className="admin-list-actions">
                        <QuickPriceForm expectedPrice={product.price} productId={product.id} productName={product.name} />
                        <QuickStockForm
                          expectedStock={product.stock_quantity}
                          productId={product.id}
                          productName={product.name}
                        />
                        <Link
                          className="admin-row-button"
                          href={`/product/${product.slug}`}
                          target="_blank"
                          title={`Відкрити ${product.name} у магазині`}
                        >
                          <ExternalLink aria-hidden size={16} strokeWidth={1.8} />
                          <span className="sr-only">
                            Відкрити {product.name} у магазині
                          </span>
                        </Link>
                        <Link
                          className="admin-row-button"
                          href={catalogEditorHref("products", product.id, returnCatalog)}
                          title={`Редагувати ${product.name}`}
                        >
                          <Pencil aria-hidden size={16} strokeWidth={1.8} />
                          <span className="sr-only">
                            Редагувати {product.name}
                          </span>
                        </Link>
                        <ProductDeleteButton
                          productId={product.id}
                          productName={product.name}
                        />
                      </div>
                    </div>
                  ))}
                  </AdminProductBulkForm> : (
                  <div className="admin-empty">
                    <PackageOpen aria-hidden size={24} strokeWidth={1.6} />
                    <p>
                      {searchQuery ||
                      activeCategory ||
                      activeFilter !== "all"
                        ? "За вибраними умовами товарів не знайдено"
                        : "Товарів поки немає"}
                    </p>
                  </div>
                )}
                <div className="admin-order-results">
                  <span>Знайдено: {filteredProductCount}</span>
                  {pageCount > 1 ? (
                    <nav aria-label="Сторінки товарів">
                      {currentPage > 1 ? (
                        <Link
                          href={catalogHref({
                            category: activeCategory,
                            page: currentPage - 1,
                            query: searchQuery,
                            sort: activeSort,
                            stock: activeFilter,
                          })}
                          title="Попередня сторінка"
                        >
                          <ArrowLeft
                            aria-hidden
                            size={17}
                            strokeWidth={1.8}
                          />
                          <span className="sr-only">Попередня сторінка</span>
                        </Link>
                      ) : (
                        <span aria-hidden className="is-disabled">
                          <ArrowLeft size={17} strokeWidth={1.8} />
                        </span>
                      )}
                      <strong>
                        {currentPage} / {pageCount}
                      </strong>
                      {currentPage < pageCount ? (
                        <Link
                          href={catalogHref({
                            category: activeCategory,
                            page: currentPage + 1,
                            query: searchQuery,
                            sort: activeSort,
                            stock: activeFilter,
                          })}
                          title="Наступна сторінка"
                        >
                          <ArrowRight
                            aria-hidden
                            size={17}
                            strokeWidth={1.8}
                          />
                          <span className="sr-only">Наступна сторінка</span>
                        </Link>
                      ) : (
                        <span aria-hidden className="is-disabled">
                          <ArrowRight size={17} strokeWidth={1.8} />
                        </span>
                      )}
                    </nav>
                  ) : null}
                </div>
              </div>
            </div>
          </section>

          <section className="admin-section" aria-labelledby="categories-title">
            <div className="admin-section-title">
              <FolderTree aria-hidden size={21} strokeWidth={1.8} />
              <h2 id="categories-title">Категорії</h2>
            </div>
            <div className={styles.list}>
              <details className={styles.creation}>
                <summary><Plus aria-hidden size={17} /> Додати категорію</summary>
                <div className="admin-tool"><CategoryForm /></div>
              </details>
              <div className="admin-list admin-catalog-list" aria-label="Список категорій">
                {categories.length ? (
                  categories.map((category) => (
                    <div className={`admin-list-row ${styles.entry}`} id={`category-${category.id}`} key={category.id}>
                      <div>
                        <strong>{category.name}</strong>
                        <span>/{category.slug}</span>
                      </div>
                      <div className="admin-list-actions">
                        <span
                          className={
                            category.is_active
                              ? "admin-state admin-state-active"
                              : "admin-state"
                          }
                        >
                          {category.is_active ? "Активна" : "Прихована"}
                        </span>
                        <Link
                          className="admin-row-button"
                          href={catalogEditorHref("categories", category.id, returnCatalog)}
                          title={`Редагувати ${category.name}`}
                        >
                          <Pencil aria-hidden size={16} strokeWidth={1.8} />
                          <span className="sr-only">
                            Редагувати {category.name}
                          </span>
                        </Link>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="admin-empty">
                    <FolderTree aria-hidden size={24} strokeWidth={1.6} />
                    <p>Категорій поки немає</p>
                  </div>
                )}
              </div>
            </div>
          </section>

          <nav className={styles.shortcuts} aria-label="Інші інструменти магазину">
        <Link href="/admin/appearance">Оформлення магазину</Link>
        <Link href="/admin/recipes">Рецепти та ідеї подачі</Link>
        <Link href="/admin/business-applications">Заявки від закладів</Link>
        {storePromotionsEnabled() ? <Link href="/admin/promotions">Промокоди</Link> : null}
        {process.env.DREAMSHOP_COMMUNITY_ENABLED === "1" ? <Link href="/admin/reviews">Модерація відгуків</Link> : null}

          </nav>
        </div>
      </div>
    </main>
  );
}
