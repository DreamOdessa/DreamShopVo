export type AccountPricing = { percent: number; label: string };
export const noAccountPricing: AccountPricing = { percent: 0, label: "Персональна знижка" };

export function normalizeDiscountPercent(percent: number) {
  return Number.isFinite(percent) ? Math.min(100, Math.max(0, percent)) : 0;
}

/** Match Postgres: round the final unit price to kopecks, then multiply. */
export function discountedUnitPrice(price: number, percent: number, excluded = false) {
  if (excluded) return price;
  const cents = Math.round(price * 100);
  const basisPoints = Math.round(normalizeDiscountPercent(percent) * 100);
  const factor = 10_000 - basisPoints;
  // Split before multiplying to preserve precision at the DB price limit.
  return (Math.floor(cents / 10_000) * factor +
    Math.round((cents % 10_000) * factor / 10_000)) / 100;
}

export function displayedPrice(price: number, originalPrice: number | null, percent: number, excluded: boolean) {
  const current = discountedUnitPrice(price, percent, excluded);
  const previous = excluded ? null : current < price ? price : originalPrice && originalPrice > price ? originalPrice : null;
  return { current, previous };
}
