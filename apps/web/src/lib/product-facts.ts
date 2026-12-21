import { unstable_cache } from "next/cache";

import { createPublicClient } from "./supabase/public";
import { normalizeProductFacts, productFactsKey, PRODUCT_FACTS_TAG } from "./product-facts-model";

const readFacts = unstable_cache(async (id: string) => {
  const { data, error } = await createPublicClient().from("site_settings").select("value")
    .eq("key", productFactsKey(id)).eq("is_public", true).maybeSingle();
  if (error) throw new Error("Product facts unavailable.");
  return normalizeProductFacts(data?.value);
}, ["dreamshop-product-facts-v1"], { revalidate: 300, tags: [PRODUCT_FACTS_TAG] });

export async function getProductFacts(id: string) {
  try { return await readFacts(id); } catch { return normalizeProductFacts(null); }
}
