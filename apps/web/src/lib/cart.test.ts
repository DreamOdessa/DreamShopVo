import { describe, expect, it } from "vitest";

import { cartTotals } from "./cart";

describe("cart and checkout totals", () => {
  it("shows the same personal discount for the fixture order", () => {
    expect(cartTotals(360, 5)).toEqual({ normalizedDiscount: 5, discountAmount: 18, total: 342 });
  });
  it("rounds a fractional discount to kopecks and bounds the rate", () => {
    expect(cartTotals(199.99, 12.5).total).toBe(174.99);
    expect(cartTotals(200, 120).total).toBe(0);
    expect(cartTotals(200, -1).total).toBe(200);
  });
});
