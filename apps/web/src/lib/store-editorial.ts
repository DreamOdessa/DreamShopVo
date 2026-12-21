import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./supabase/database.types";
import { createPublicClient } from "./supabase/public";

export type EditorialLinkedProduct = {
  product_id: string;
  quantity: number;
  label?: string;
};

type EditorialChange = {
  kind: "recipe" | "serving";
  title: string;
  description: string;
  ingredients: string[];
  steps: string[];
  serving_tip: string;
  category_id: string | null;
  published: boolean;
  photo_object_key?: string | null;
  linked_products?: EditorialLinkedProduct[];
};
export type EditorialEntry = EditorialChange & {
  photo_object_key: string | null;
  linked_products: EditorialLinkedProduct[];
  id: string;
  created_at: string;
  updated_at: string;
};
type Schema = Database["public"];
type EditorialDatabase = { public: Schema & {
  Tables: Schema["Tables"] & {
    store_editorial_entries: {
      Row: EditorialEntry;
      Insert: EditorialChange;
      Update: Partial<EditorialChange>;
      Relationships: [];
    };
  };
} };

export const editorialPageSize = 12;

export function getEditorialPageNumber(input: string | undefined) {
  const page = Number(input);
  return Number.isSafeInteger(page) && page > 0 ? Math.min(page, 5000) : 1;
}

export function editorialClient(client: SupabaseClient<Database>) {
  return client as unknown as SupabaseClient<EditorialDatabase>;
}

export async function getPublishedEditorial(page: number) {
  const offset = (page - 1) * editorialPageSize;
  const { data, error } = await editorialClient(createPublicClient())
    .from("store_editorial_entries")
    .select("id,kind,title,description,photo_object_key")
    .eq("published", true)
    .order("created_at", { ascending: false })
    .order("id")
    .range(offset, offset + editorialPageSize);

  return error
    ? { entries: [], hasMore: false, failed: true }
    : { entries: data.slice(0, editorialPageSize), hasMore: data.length > editorialPageSize, failed: false };
}

export async function getPublishedEditorialById(id: string) {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    return { entry: null, failed: false };
  }

  const { data, error } = await editorialClient(createPublicClient())
    .from("store_editorial_entries")
    .select("id,kind,title,description,ingredients,steps,serving_tip,category_id,photo_object_key,linked_products")
    .eq("id", id)
    .eq("published", true)
    .maybeSingle();

  return { entry: data, failed: Boolean(error) };
}
