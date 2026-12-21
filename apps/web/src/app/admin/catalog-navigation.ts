const CATALOG_PARAMS = ["q", "category", "stock", "sort", "page"] as const;

export function catalogEditorHref(
  kind: "products" | "categories",
  id: string,
  catalogHref: string,
) {
  const catalog = new URL(catalogHref, "https://catalog.invalid");
  const query = new URLSearchParams();
  for (const name of CATALOG_PARAMS) {
    const value = catalog.searchParams.get(name);
    if (value) query.set(name, value);
  }
  const search = query.size ? `?${query}` : "";
  return `/admin/${kind}/${encodeURIComponent(id)}${search}`;
}

export function editorCatalogHref(
  kind: "products" | "categories",
  id: string,
  params: Record<string, string | string[] | undefined>,
) {
  const query = new URLSearchParams();
  for (const name of CATALOG_PARAMS) {
    const value = params[name];
    if (typeof value === "string" && value && value.length <= 120) query.set(name, value);
  }

  const prefix = kind === "products" ? "product" : "category";
  const search = query.size ? `?${query}` : "";
  return `/admin${search}#${prefix}-${encodeURIComponent(id)}`;
}
