import { describe, expect, it } from "vitest";
import { catalogEditorHref, editorCatalogHref } from "./catalog-navigation";

describe("admin catalog return links", () => {
  it("returns to the original item with query, category, ordering, availability and page", () => {
    const search = { q: "манго", category: "fruit", sort: "price_low", stock: "active", page: "2" };
    const path = catalogEditorHref("products", "p1", `/admin?${new URLSearchParams(search)}#products-title`);
    const url = new URL(path, "https://test.invalid");
    expect(url.pathname).toBe("/admin/products/p1");
    expect(Object.fromEntries(url.searchParams)).toEqual(search);
    const back = new URL(editorCatalogHref("products", "p1", Object.fromEntries(url.searchParams)), url);
    expect(back.pathname).toBe("/admin");
    expect(back.hash).toBe("#product-p1");
    expect(Object.fromEntries(back.searchParams)).toEqual(search);
  });

  it("never carries arbitrary return paths, ambiguous values or excessive text", () => {
    const url = editorCatalogHref("categories", "c1", {
      returnTo: "https://example.invalid",
      q: ["ambiguous", "search"],
      sort: "x".repeat(200),
      page: "3",
    });
    expect(url).toBe("/admin?page=3#category-c1");
  });
});
