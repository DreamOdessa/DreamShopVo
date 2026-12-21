import { unstable_cache } from "next/cache";

import { createPublicClient } from "./supabase/public";
import { defaultHomeAppearance, HOME_APPEARANCE_KEY, HOME_APPEARANCE_TAG, normalizeHomeAppearance } from "./home-appearance-model";

const read = unstable_cache(async () => {
  const { data, error } = await createPublicClient().from("site_settings")
    .select("value").eq("key", HOME_APPEARANCE_KEY).eq("is_public", true).maybeSingle();
  if (error) throw new Error("Home appearance unavailable.");
  return normalizeHomeAppearance(data?.value);
}, [HOME_APPEARANCE_KEY], { revalidate: 300, tags: [HOME_APPEARANCE_TAG] });

export async function getHomeAppearance() {
  try { return await read(); } catch { return defaultHomeAppearance; }
}
