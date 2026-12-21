import { ArrowLeft, FolderTree, ImageIcon } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { getAdminContext } from "../../../../lib/auth/admin";
import { getApiUrl } from "../../../../lib/env";

import { editorCatalogHref } from "../../catalog-navigation";
import styles from "../../catalog-editor.module.css";
import { AdminNavigation } from "../../admin-navigation";
import { CategoryImageManager } from "../../category-image-manager";
import { CategoryEditForm } from "../../category-edit-form";

export const metadata: Metadata = {
  title: "Редагування категорії - DreamShop Admin",
  robots: {
    follow: false,
    index: false,
  },
};

type CategoryRow = {
  description: string;
  id: string;
  is_active: boolean;
  name: string;
  show_in_showcase: boolean;
  slug: string;
  sort_order: number;
};

type CategoryPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type MediaRow = {
  alt_text: string;
  object_key: string;
};

function publicMediaUrl(apiUrl: string, key: string) {
  const encodedKey = key.split("/").map(encodeURIComponent).join("/");

  return `${apiUrl}/media/${encodedKey}`;
}

export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const { isAdmin, supabase, userId } = await getAdminContext();

  if (!userId) {
    redirect("/auth");
  }

  if (!isAdmin) {
    redirect("/account");
  }

  const { id } = await params;
  const catalogHref = editorCatalogHref("categories", id, await searchParams);
  const [categoryResult, mediaResult] = await Promise.all([
    supabase
      .from("categories")
      .select(
        "id,name,slug,description,is_active,show_in_showcase,sort_order",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("category_media")
      .select("object_key,alt_text,kind,mime_type")
      .eq("category_id", id)
      .order("sort_order").order("created_at"),
  ]);

  if (categoryResult.error || !categoryResult.data) {
    notFound();
  }

  if (mediaResult.error) {
    throw new Error("Unable to load category cover.");
  }

  const category = categoryResult.data as CategoryRow;
  const media = mediaResult.data?.find(({ kind, mime_type }) => kind === "cover" && mime_type.startsWith("image/")) as MediaRow | undefined;
  const showcase = mediaResult.data?.find(({ kind, mime_type }) => kind === "showcase" && mime_type.startsWith("image/"));
  const apiUrl = getApiUrl();
  const previewMedia = showcase ?? media;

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
              <p>Категорія</p>
              <h1>{category.name}</h1>
            </div>
          </header>

          <nav className={styles.sectionLinks} aria-label="Розділи редагування">
            <a href="#category-edit">Налаштування</a>
            <a href="#category-media">Зображення</a>
          </nav>

          <section className="admin-section" aria-labelledby="category-edit">
            <div className="admin-section-title">
              <FolderTree aria-hidden size={21} strokeWidth={1.8} />
              <h2 id="category-edit">Налаштування категорії</h2>
            </div>
            <div className="admin-tool admin-edit-tool">
              <CategoryEditForm
                previewImage={previewMedia ? {
                  url: publicMediaUrl(apiUrl, previewMedia.object_key),
                  altText: previewMedia.alt_text,
                } : undefined}
                category={{
                  description: category.description,
                  id: category.id,
                  isActive: category.is_active,
                  name: category.name,
                  showInShowcase: category.show_in_showcase,
                  slug: category.slug,
                  sortOrder: category.sort_order,
                }}
              />
            </div>
          </section>

          <section className="admin-section" aria-labelledby="category-media">
            <div className="admin-section-title">
              <ImageIcon aria-hidden size={21} strokeWidth={1.8} />
              <h2 id="category-media">Обкладинка</h2>
            </div>
            <p className={styles.mediaNote}>JPEG, PNG, WebP або AVIF · до 10 МБ на файл</p>
            <div className={styles.categoryImages}>
            <CategoryImageManager
              apiUrl={apiUrl}
              categoryId={category.id}
              categoryName={category.name}
              currentImage={
                media
                  ? {
                      altText: media.alt_text,
                      url: publicMediaUrl(apiUrl, media.object_key),
                    }
                  : null
              }
            />
            <CategoryImageManager
              apiUrl={apiUrl}
              categoryId={category.id}
              categoryName={category.name}
              kind="showcase"
              currentImage={showcase ? { altText: showcase.alt_text, url: publicMediaUrl(apiUrl, showcase.object_key) } : null}
            />
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
