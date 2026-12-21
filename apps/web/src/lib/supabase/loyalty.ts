import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, Json } from "./database.types";

type LoyaltyTable = {
  Row: { singleton: boolean; enabled: boolean; tiers: Json };
  Insert: never;
  Update: { enabled?: boolean; tiers?: Json };
  Relationships: [];
};

type LoyaltyDatabase = {
  public: Omit<Database["public"], "Tables"> & {
    Tables: Database["public"]["Tables"] & { loyalty_program_settings: LoyaltyTable };
  };
};

// Keep the new migration's narrow table contract separate from concurrent migrations.
export function loyaltyClient(client: SupabaseClient<Database>) {
  return client as unknown as SupabaseClient<LoyaltyDatabase>;
}
