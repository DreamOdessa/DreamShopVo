import Link from "next/link";

import type { CatalogCategory } from "../../lib/catalog";
import { catalogPath, type CatalogFilters } from "../../lib/catalog-filters";

type CategoryNavProps = {
  activeSlug?: string;
  categories: CatalogCategory[];
  filters: CatalogFilters;
};

export function CategoryNav({
  activeSlug,
  categories,
  filters,
}: CategoryNavProps) {
  const currentFilters = { ...filters, page: 1 };
  return (
    <nav className="catalog-category-nav" aria-label="Категорії товарів">
      <Link
        aria-current={!activeSlug ? "page" : undefined}
        href={catalogPath("/catalog", currentFilters)}
      >
        Усі товари
      </Link>
      {categories.map((category) => (
        <Link
          aria-current={activeSlug === category.slug ? "page" : undefined}
          href={catalogPath(`/catalog/${encodeURIComponent(category.slug)}`, currentFilters)}
          key={category.id}
        >
          {category.name}
        </Link>
      ))}
    </nav>
  );
}
