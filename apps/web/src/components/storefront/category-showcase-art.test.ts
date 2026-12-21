import { describe, expect, it } from "vitest";

import { categoryComposition } from "./category-showcase-art";

describe("category editorial compositions", () => {
  it.each([
    ["chips", "chips"],
    ["fruit-powders", "powders"],
    ["solodoshchi", "sweets"],
    ["syrups", "syrups"],
    ["syropy", "syrups"],
    ["dried-flowers", "flowers"],
    ["natural-teas", "tea"],
    ["natural-cha", "tea"],
    ["decorations", "garnish"],
    ["dlia-kokteiliv", "garnish"],
    ["new-catalog-category", "catalog"],
  ])("uses the right composition for %s", (slug, composition) => {
    expect(categoryComposition(slug)).toBe(composition);
  });
});
