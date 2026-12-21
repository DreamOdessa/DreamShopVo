import { describe, expect, it } from "vitest";
import { discountedUnitPrice, displayedPrice } from "./account-pricing";
import { cartTotals, type CartItem } from "./cart";

describe("account pricing", () => {
  it("shows the selling price before the account discount, not a historical retail price", () => {
    expect(displayedPrice(180, 220, 7, false)).toEqual({ current: 167.4, previous: 180 });
    expect(displayedPrice(180, 220, 0, false)).toEqual({ current: 180, previous: 220 });
    expect(displayedPrice(180, 220, 100, true)).toEqual({ current: 180, previous: null });
  });

  it("rounds the final unit price the same way as the checkout database", () => {
    expect(discountedUnitPrice(0.05, 50)).toBe(0.03);
    expect(discountedUnitPrice(9999999999.99, 0)).toBe(9999999999.99);
    expect(discountedUnitPrice(180, 2.5)).toBe(175.5);
    expect(discountedUnitPrice(180, 100)).toBe(0);
  });

  it("calculates quantities and excludes ineligible and unavailable items", () => {
    const item: CartItem = {
      id: "a", imageObjectKey: null, inStock: true, name: "Item", price: 0.05,
      quantity: 3, slug: "item", stockQuantity: 10,
    };
    const totals = cartTotals([item,
      { ...item, id: "b", price: 10, quantity: 1, excludeFromDiscounts: true },
      { ...item, id: "c", price: 99, inStock: false }], 50);
    expect(totals).toEqual({ subtotal: 10.15, percent: 50, discount: 0.06, total: 10.09 });
  });
});
