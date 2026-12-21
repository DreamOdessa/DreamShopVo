import { describe, expect, it } from "vitest";
import { parseIngredientLinks, recipePhotoKey } from "./recipe-input";

const product_id = "12345678-1234-4234-8234-123456789abc";
describe("recipe ingredient links", () => {
  it("normalizes labels, rejects duplicates and prevents invalid cart quantities", () => {
    expect(parseIngredientLinks(JSON.stringify([{ product_id, quantity: 2, label: " 20 мл " }]))).toEqual([{ product_id, quantity: 2, label: "20 мл" }]);
    expect(parseIngredientLinks(JSON.stringify([{ product_id, quantity: 1 }, { product_id, quantity: 2 }]))).toBeNull();
    expect(parseIngredientLinks(JSON.stringify([{ product_id, quantity: 0 }]))).toBeNull();
    expect(parseIngredientLinks(JSON.stringify([{ product_id, quantity: 100 }]))).toBeNull();
    expect(parseIngredientLinks(JSON.stringify([{ product_id, quantity: 1, forged_field: true }]))).toBeNull();
  });
  it("accepts keys issued by the existing Worker and not arbitrary URLs", () => {
    expect(recipePhotoKey.test(`categories/2026/12/${product_id}.webp`)).toBe(true);
    expect(recipePhotoKey.test(`https://example.org/categories/2026/12/${product_id}.webp`)).toBe(false);
    expect(recipePhotoKey.test(`categories/2026/13/${product_id}.svg`)).toBe(false);
  });
});
