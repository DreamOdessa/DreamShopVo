export const MAX_LOYALTY_TIERS = 4;

export type LoyaltyTier = {
  name: string;
  orders: number;
  benefit: string;
};

export function parseLoyaltyTiers(input: unknown): LoyaltyTier[] | null {
  if (!Array.isArray(input) || input.length > MAX_LOYALTY_TIERS) return null;
  let previous = -1;
  const tiers: LoyaltyTier[] = [];
  for (const row of input) {
    if (typeof row !== "object" || row === null) return null;
    const { name, orders, benefit } = row as Partial<LoyaltyTier>;
    if (typeof name !== "string" || typeof benefit !== "string" ||
        typeof orders !== "number" || !Number.isInteger(orders) ||
        orders <= previous || orders > 999999) return null;

    const title = name.trim();
    const description = benefit.trim();
    if (!title || [...title].length > 60 || !description || [...description].length > 400) {
      return null;
    }
    tiers.push({ name: title, orders, benefit: description });
    previous = orders;
  }
  return tiers;
}

export function parseLoyaltySettings(form: FormData):
  { enabled: boolean; tiers: LoyaltyTier[] } | null {
  const rows = [];
  for (let index = 0; index < MAX_LOYALTY_TIERS; index += 1) {
    const name = form.get(`name-${index}`);
    const orders = form.get(`orders-${index}`);
    const benefit = form.get(`benefit-${index}`);
    if ([name, orders, benefit].every((field) => field === null || field === "")) continue;
    if (typeof orders !== "string" || !/^(0|[1-9][0-9]{0,5})$/.test(orders)) return null;
    rows.push({ name, orders: Number(orders), benefit });
  }
  const tiers = parseLoyaltyTiers(rows);
  const enabled = form.get("enabled") === "on";
  return tiers && (!enabled || tiers.length > 0) ? { enabled, tiers } : null;
}

export function loyaltyProgress(tiers: readonly LoyaltyTier[], deliveredOrders: number) {
  const nextIndex = tiers.findIndex((tier) => tier.orders > deliveredOrders);
  return {
    current: nextIndex === -1 ? tiers.at(-1) : tiers[nextIndex - 1],
    next: nextIndex === -1 ? undefined : tiers[nextIndex],
  };
}
