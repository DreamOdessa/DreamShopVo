import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "./supabase/database.types";

export type StorePromotion = {
  id: string;
  kind: "bundle" | "code";
  label: string;
  code: string | null;
  percent: number;
  product_ids: string[];
  enabled: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
};

export type ClaimedPromotion = { label: string; percent: number; ends_at: string | null };

export type StoreOrderQuote = {
  item_subtotal: number;
  savings: number;
  merchandise_total: number;
  discount_source: "none" | "personal" | "bundle" | "code";
  discount_label: string | null;
};

type Public = Database["public"];
type ExistingOrder = Public["Functions"]["create_order"];
type PromotionsDatabase = {
  public: Omit<Public, "Tables" | "Functions"> & {
    Tables: Public["Tables"] & {
      store_promotions: {
        Row: StorePromotion;
        Insert: Omit<StorePromotion, "id" | "created_at">;
        Update: Partial<Omit<StorePromotion, "id" | "created_at">>;
        Relationships: [];
      };
    };
    Functions: Public["Functions"] & {
      claim_store_promo_code: {
        Args: { p_code: string };
        Returns: ClaimedPromotion[];
      };
      get_claimed_store_promo_codes: {
        Args: Record<never, never>;
        Returns: ClaimedPromotion[];
      };
      quote_store_order: {
        Args: { p_items: ExistingOrder["Args"]["p_items"]; p_promotion_code: string };
        Returns: StoreOrderQuote[];
      };
      create_order_with_promotions: {
        Args: ExistingOrder["Args"] & { p_promotion_code: string; p_expected_total: number };
        Returns: ExistingOrder["Returns"];
      };
    };
  };
};

// The feature has an additive migration of its own; extend the current types
// locally until deployed environments share the new schema.
export function withStorePromotions(client: SupabaseClient<Database>) {
  return client as unknown as SupabaseClient<PromotionsDatabase>;
}

export function storePromotionsEnabled() {
  return process.env.DREAMSHOP_PROMOTIONS_ENABLED === "true";
}

export function isStoreBundlesEnabled() {
  return storePromotionsEnabled() && process.env.DREAMSHOP_BUNDLES_ENABLED === "true";
}

export function normalizePromoCode(raw: string) {
  return raw.trim().toUpperCase();
}

export function validPromoCode(value: string) {
  return /^[A-Z0-9-]{6,32}$/.test(value);
}
