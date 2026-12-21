import { describe, expect, it } from "vitest";

import { loyaltyProgress, parseLoyaltySettings, parseLoyaltyTiers } from "./loyalty";

const tiers = [
  { name: "Перший рівень", orders: 1, benefit: "Опис першого рівня" },
  { name: "Другий рівень", orders: 4, benefit: "Опис другого рівня" },
];

describe("loyalty settings", () => {
  it("allows an empty program only while it is disabled", () => {
    const form = new FormData();
    expect(parseLoyaltySettings(form)).toEqual({ enabled: false, tiers: [] });
    form.set("enabled", "on");
    expect(parseLoyaltySettings(form)).toBeNull();
  });

  it("accepts owner-configured tiers, including a starting level at zero", () => {
    const form = new FormData();
    form.set("enabled", "on");
    form.set("name-0", "   Перший рівень ");
    form.set("orders-0", "0");
    form.set("benefit-0", " Опис першого рівня ");
    expect(parseLoyaltySettings(form)).toEqual({
      enabled: true,
      tiers: [{ ...tiers[0], orders: 0 }],
    });
  });

  it("requires distinct ascending thresholds and complete terms", () => {
    expect(parseLoyaltyTiers([...tiers].reverse())).toBeNull();
    expect(parseLoyaltyTiers([tiers[0], { ...tiers[1], orders: 1 }])).toBeNull();
    expect(parseLoyaltyTiers([{ ...tiers[0], benefit: " " }])).toBeNull();
    expect(parseLoyaltyTiers([{ ...tiers[0], orders: 1.5 }])).toBeNull();
    expect(parseLoyaltyTiers([{ ...tiers[0], orders: -1 }])).toBeNull();
  });

  it("reports the current tier and next threshold without monetary awards", () => {
    expect(loyaltyProgress(tiers, 0)).toEqual({ current: undefined, next: tiers[0] });
    expect(loyaltyProgress(tiers, 1)).toEqual({ current: tiers[0], next: tiers[1] });
    expect(loyaltyProgress(tiers, 4)).toEqual({ current: tiers[1], next: undefined });
  });
});
