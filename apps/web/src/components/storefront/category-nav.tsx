import Link from "next/link";

import type { CatalogCategory } from "../../lib/catalog";

import { catalogPath, type CatalogFilters } from "../../lib/catalog-filters";

type CategoryNavProps = {
  filters: CatalogFilters;
  activeSlug?: string;
  categories: CatalogCategory[];
};

export function CategoryNav({
  filters,
  activeSlug,
  categories,
}: CategoryNavProps) {
  const firstPage = { ...filters, page: 1 };
  return (
    <nav className="catalog-category-nav" aria-label="Категорії товарів">
      <Link
        aria-current={!activeSlug ? "page" : undefined}
        href={catalogPath("/catalog", firstPage)}
      >
        Усі товари
      </Link>
      {categories.map((category) => (
        <Link
          aria-current={activeSlug === category.slug ? "page" : undefined}
          href={catalogPath(`/catalog/${encodeURIComponent(category.slug)}`, firstPage)}
          key={category.id}
        >
          {category.name}
        </Link>
      ))}
    </nav>
  );
}
