import { ArrowLeft, ImageIcon, Settings2 } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { getAdminContext } from "../../../../lib/auth/admin";
import { getApiUrl } from "../../../../lib/env";

import { DuplicateProductForm } from "../../admin-product-operations";
import { editorCatalogHref } from "../../catalog-navigation";
import styles from "../../catalog-editor.module.css";
import { AdminNavigation } from "../../admin-navigation";
import type { ProductImageSlot } from "../../media-actions";
import { ProductEditForm } from "../../product-edit-form";
import { ProductImageManager } from "../../product-image-manager";

export const metadata: Metadata = {
  title: "Редагування товару - DreamShop Admin",
  robots: {
    follow: false,
    index: false,
  },
};

type ProductRow = {
  category_id: string;
  description: string;
  exclude_from_discounts: boolean;
  id: string;
  ingredients: string[];
  in_stock: boolean;
  is_active: boolean;
  is_popular: boolean;
  name: string;
  organic: boolean;
  original_price: number | null;
  price: number;
  slug: string;
  sort_order: number;
  stock_quantity: number | null;
  weight: string | null;
};

type CategoryRow = {
  id: string;
  name: string;
};

type MediaRow = {
  alt_text: string;
  object_key: string;
  sort_order: number;
};

type ProductPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function publicMediaUrl(apiUrl: string, key: string) {
  const encodedKey = key.split("/").map(encodeURIComponent).join("/");

  return `${apiUrl}/media/${encodedKey}`;
}

export default async function ProductPage({ params, searchParams }: ProductPageProps) {
  const { isAdmin, supabase, userId } = await getAdminContext();

  if (!userId) {
    redirect("/auth");
  }

  if (!isAdmin) {
    redirect("/account");
  }

  const { id } = await params;
  const catalogHref = editorCatalogHref("products", id, await searchParams);
  const [productResult, categoriesResult, mediaResult] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id,category_id,name,slug,description,price,original_price,organic,in_stock,is_active,is_popular,weight,ingredients,sort_order,stock_quantity,exclude_from_discounts",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("categories").select("id,name").order("sort_order").order("name"),
    supabase
      .from("product_media")
      .select("object_key,alt_text,sort_order")
      .eq("product_id", id)
      .in("sort_order", [0, 1, 2])
      .order("sort_order"),
  ]);

  if (productResult.error || !productResult.data) {
    notFound();
  }

  if (categoriesResult.error || mediaResult.error) {
    throw new Error("Unable to load product settings.");
  }

  const product = productResult.data as ProductRow;
  const categories = (categoriesResult.data ?? []) as CategoryRow[];
  const media = (mediaResult.data ?? []) as MediaRow[];
  const apiUrl = getApiUrl();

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
        <Link className="icon-button" href={catalogHref} scroll={false} title="До каталогу">
          <ArrowLeft aria-hidden size={20} strokeWidth={1.8} />
          <span className="sr-only">До каталогу</span>
        </Link>
      </header>

      <div className="admin-layout">
        <AdminNavigation active="catalog" />

        <div className={`admin-content ${styles.editor}`}>
          <header className="admin-page-heading">
            <div>
              <p>Товар</p>
              <h1>{product.name}</h1>
              {!product.is_active && <p>Приховано з магазину</p>}
            </div>
          </header>
          <nav className={styles.sectionLinks} aria-label="Розділи редагування">
            <a href="#product-edit">Налаштування</a>
            <a href="#product-media">Зображення</a>
            <Link href={`/admin/appearance/product-facts/${product.id}`}>Дані на етикетці</Link>
          </nav>
          <div className={styles.productExtras}><DuplicateProductForm productId={product.id} /></div>

          <section className="admin-section" aria-labelledby="product-edit">
            <div className="admin-section-title">
              <Settings2 aria-hidden size={21} strokeWidth={1.8} />
              <h2 id="product-edit">Дані товару</h2>
            </div>
            <div className="admin-tool admin-edit-tool">
              <ProductEditForm
                categories={categories}
                previewImage={media[0] ? {
                  altText: media[0].alt_text,
                  url: publicMediaUrl(apiUrl, media[0].object_key),
                } : undefined}
                product={{
                  categoryId: product.category_id,
                  description: product.description,
                  excludeFromDiscounts: product.exclude_from_discounts,
                  id: product.id,
                  ingredients: product.ingredients,
                  inStock: product.in_stock,
                  isActive: product.is_active,
                  isPopular: product.is_popular,
                  name: product.name,
                  organic: product.organic,
                  originalPrice: product.original_price,
                  price: product.price,
                  slug: product.slug,
                  sortOrder: product.sort_order,
                  stockQuantity: product.stock_quantity,
                  weight: product.weight,
                }}
              />
            </div>
          </section>

          <section className="admin-section" aria-labelledby="product-media">
            <div className="admin-section-title">
              <ImageIcon aria-hidden size={21} strokeWidth={1.8} />
              <h2 id="product-media">Фотографії товару</h2>
            </div>
            <p className={styles.mediaNote}>JPEG, PNG, WebP або AVIF · до 10 МБ на файл</p>
            <ProductImageManager
              apiUrl={apiUrl}
              images={media.map((image) => ({
                altText: image.alt_text,
                objectKey: image.object_key,
                slot: image.sort_order as ProductImageSlot,
                url: publicMediaUrl(apiUrl, image.object_key),
              }))}
              productId={product.id}
              productName={product.name}
              reorderEnabled={process.env.DREAMSHOP_MEDIA_REORDER_ENABLED === "1" || process.env.NEXT_PUBLIC_E2E_MOCK === "1"}
            />
          </section>
        </div>
      </div>
    </main>
  );
}
