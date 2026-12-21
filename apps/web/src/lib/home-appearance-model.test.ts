import { describe, expect, it } from "vitest";

import { defaultHomeAppearance, normalizeHomeAppearance } from "./home-appearance-model";
import { normalizeProductFacts, productFactsKey } from "./product-facts-model";

describe("store appearance", () => {
  it("retains the current storefront when no settings exist", () => {
    expect(normalizeHomeAppearance(null)).toEqual(defaultHomeAppearance);
  });

  it("keeps only recognized section keys and internal destinations", () => {
    const result = normalizeHomeAppearance({
      order: ["quick", "popular", "popular", "not-a-section"],
      hidden: ["quick", "showcase", "announcement", 12],
      title: "  Назва  магазину ",
      announcement: "Оголошення",
      announcementLink: "https://example.invalid/",
    });
    expect(result.title).toBe("Назва магазину");
    expect(result.order).toEqual(["popular", "showcase", "announcement"]);
    expect(result.hidden).toEqual(["showcase"]);
    expect(result.announcementLink).toBe("");
  });
});

describe("product label facts", () => {
  it("never supplies default dietary claims or publishes unrelated keys", () => {
    expect(normalizeProductFacts({ allergens: null, nutrition: " Стандартний текст ", internal: "hidden" })).toEqual({
      allergens: "", nutrition: "Стандартний текст", storage: "", serving: "",
    });
    expect(productFactsKey("1234ABC")).toBe("product.facts.1234abc");
  });
});
