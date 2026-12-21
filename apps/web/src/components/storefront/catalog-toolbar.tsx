import { Search, X } from "lucide-react";
import Link from "next/link";

import { CatalogSearchInput } from "./catalog-search-input";
import { catalogPath, type CatalogFilters, type CatalogSort } from "../../lib/catalog-filters";

type CatalogToolbarProps = {
  action: string;
  availableOnly: boolean;
  maxPrice: number | null;
  minPrice: number | null;
  search: string;
  sort: CatalogSort;
};

export function CatalogToolbar({
  action,
  availableOnly,
  maxPrice,
  minPrice,
  search,
  sort,
}: CatalogToolbarProps) {
  const filters: CatalogFilters = { page: 1, availableOnly, maxPrice, minPrice, search, sort };
  const priceLabels = new Intl.NumberFormat("uk-UA", { style: "currency", currency: "UAH" });
  const sortLabels: Record<Exclude<CatalogSort, "featured">, string> = {
    newest: "Спочатку нові", "price-asc": "Від дешевих", "price-desc": "Від дорогих",
  };
  const conditions: { key: keyof CatalogFilters; label: string; reset: Partial<CatalogFilters> }[] = [];
  if (search) conditions.push({ key: "search", label: `Пошук: ${search}`, reset: { search: "" } });
  if (availableOnly) conditions.push({ key: "availableOnly", label: "Тільки в наявності", reset: { availableOnly: false } });
  if (minPrice !== null) conditions.push({ key: "minPrice", label: `Від ${priceLabels.format(minPrice)}`, reset: { minPrice: null } });
  if (maxPrice !== null) conditions.push({ key: "maxPrice", label: `До ${priceLabels.format(maxPrice)}`, reset: { maxPrice: null } });
  if (sort !== "featured") conditions.push({ key: "sort", label: sortLabels[sort], reset: { sort: "featured" } });
  const filterCount = Number(availableOnly) + Number(minPrice !== null) + Number(maxPrice !== null);

  return (
    <form action={action} className="catalog-toolbar" method="get" key={catalogPath(action, filters)}>
      <div className="catalog-search-field">
        <Search aria-hidden size={18} strokeWidth={1.8} />
        <CatalogSearchInput inline key={search} label="Пошук товарів" initialValue={search} placeholder="Пошук за назвою" />
      </div>

      <label className="catalog-sort-field">
        <span className="sr-only">Сортування товарів</span>
        <select defaultValue={sort} name="sort">
          <option value="featured">За замовчуванням</option>
          <option value="newest">Спочатку нові</option>
          <option value="price-asc">Від дешевих</option>
          <option value="price-desc">Від дорогих</option>
        </select>
      </label>

      <details className="catalog-filter-disclosure">
        <summary>
          Фільтри
          {filterCount ? <span>{filterCount}</span> : null}
        </summary>
        <fieldset className="catalog-filter-fields">
          <legend className="sr-only">Фільтри товарів</legend>
          <label className="catalog-availability-field">
            <input
              defaultChecked={availableOnly}
              name="available"
              type="checkbox"
              value="1"
            />
            Тільки в наявності
          </label>
          <label className="catalog-price-field">
            <span>Ціна від</span>
            <input
              defaultValue={minPrice ?? ""}
              inputMode="decimal"
              min={0}
              name="min"
              placeholder="0"
              step="0.01"
              type="number"
            />
          </label>
          <label className="catalog-price-field">
            <span>до</span>
            <input
              defaultValue={maxPrice ?? ""}
              inputMode="decimal"
              min={0}
              name="max"
              placeholder="∞"
              step="0.01"
              type="number"
            />
          </label>
        </fieldset>
      </details>

      <button className="catalog-search-button" type="submit">
        <Search aria-hidden size={17} strokeWidth={1.8} />
        Знайти
      </button>

      {conditions.length ? (
        <Link className="catalog-reset-button" href={action}>
          <X aria-hidden size={17} strokeWidth={1.8} />
          Скинути
        </Link>
      ) : null}

      {conditions.length ? (
        <ul className="catalog-applied-filters" aria-label="Застосовані фільтри">
          {conditions.map(({ key, label, reset }) => (
            <li key={key}>
              <Link aria-label={`Прибрати фільтр: ${label}`} href={catalogPath(action, { ...filters, ...reset })}>
                <span>{label}</span><X aria-hidden size={15} strokeWidth={1.8} />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </form>
  );
}
