import { normalizeCatalogSearch } from "../../../lib/catalog-filters";
import { createPublicClient } from "../../../lib/supabase/public";

export async function GET(request: Request) {
  const search = normalizeCatalogSearch(new URL(request.url).searchParams.get("q") ?? undefined);
  if (search.length < 2) return Response.json({ items: [] });

  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("products")
    .select("id,name,slug,category:categories!products_category_id_fkey!inner(is_active)")
    .eq("is_active", true)
    .eq("category.is_active", true)
    .ilike("name", `%${search}%`)
    .order("in_stock", { ascending: false })
    .order("name")
    .limit(5);

  if (error) return Response.json({ items: [] }, { status: 502 });

  return Response.json({
    items: (data ?? []).map(({ id, name, slug }) => ({ id, name, slug })),
  }, { headers: { "Cache-Control": "private, max-age=30" } });
}
