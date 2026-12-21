import { beforeEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({
  getAdminContext: vi.fn(),
  refreshCatalogCache: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn((url: string) => { throw new Error(`redirect:${url}`); }),
}));
vi.mock("../../lib/auth/admin", () => ({ getAdminContext: mock.getAdminContext }));
vi.mock("../../lib/catalog-cache", () => ({ refreshCatalogCache: mock.refreshCatalogCache }));
vi.mock("next/cache", () => ({ revalidatePath: mock.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: mock.redirect }));

import { bulkUpdateProducts, createProduct, duplicateProductDraft, updateProduct, updateProductPrice } from "./actions";

const state = { message: "", status: "idle" as const };
const id = "22222222-2222-4222-8222-222222222222";
const newId = "33333333-3333-4333-8333-333333333333";
function payload(entries: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.set(key, value);
  return data;
}

function productForm() {
  return payload({
    productId: id,
    categoryId: id,
    name: "Манго",
    slug: "mango",
    price: "180",
    sortOrder: "1",
    stockQuantity: "9",
    inStock: "on",
    isActive: "on",
  });
}

describe("safe catalog operations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mock.getAdminContext.mockResolvedValue({ isAdmin: false, userId: id });
  });

  it("never tries to write unauthorized quick changes", async () => {
    await expect(updateProductPrice(state, payload({ productId: id, expectedPrice: "180", price: "199.50" })))
      .resolves.toMatchObject({ status: "error" });
    await expect(bulkUpdateProducts(state, payload({ selectedProduct: id, operation: "hide" })))
      .resolves.toMatchObject({ status: "error" });
    await expect(duplicateProductDraft(state, payload({ productId: id })))
      .resolves.toMatchObject({ status: "error" });
    expect(mock.refreshCatalogCache).not.toHaveBeenCalled();
  });

  it("rejects stale prices and keeps database guards in the update", async () => {
    const query = {
      update: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
      or: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    };
    mock.getAdminContext.mockResolvedValue({ isAdmin: true, userId: id, supabase: { from: vi.fn().mockReturnValue(query) } });
    await expect(updateProductPrice(state, payload({ productId: id, expectedPrice: "180", price: "199.50" })))
      .resolves.toMatchObject({ status: "error" });
    expect(query.update).toHaveBeenCalledWith({ price: 199.5 });
    expect(query.eq.mock.calls).toEqual([["id", id], ["price", 180]]);
    expect(query.or).toHaveBeenCalledWith("original_price.is.null,original_price.gte.199.5");
  });

  it("deduplicates selected IDs and only applies the requested approved visibility change", async () => {
    const query = {
      update: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(),
      select: vi.fn().mockResolvedValue({ data: [{ id }], error: null }),
    };
    mock.getAdminContext.mockResolvedValue({ isAdmin: true, userId: id, supabase: { from: vi.fn().mockReturnValue(query) } });
    const formData = payload({ selectedProduct: id, operation: "hide" });
    formData.append("selectedProduct", id);
    await expect(bulkUpdateProducts(state, formData)).resolves.toMatchObject({ status: "success" });
    expect(query.update).toHaveBeenCalledWith({ is_active: false });
    expect(query.in).toHaveBeenCalledWith("id", [id]);
  });

  it("creates discount-eligible products by default and respects an explicit exclusion", async () => {
    const query = {
      insert: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: { id: newId }, error: null }),
    };
    mock.getAdminContext.mockResolvedValue({ isAdmin: true, userId: id, supabase: { from: vi.fn().mockReturnValue(query) } });
    const form = productForm();
    form.set("discountExclusionPresent", "1");
    await expect(createProduct(state, form)).rejects.toThrow(`redirect:/admin/products/${newId}`);
    expect(query.insert).toHaveBeenLastCalledWith(expect.objectContaining({
      name: "Манго", price: 180, stock_quantity: 9, exclude_from_discounts: false,
    }));

    form.set("excludeFromDiscounts", "on");
    await expect(createProduct(state, form)).rejects.toThrow(`redirect:/admin/products/${newId}`);
    expect(query.insert).toHaveBeenLastCalledWith(expect.objectContaining({ exclude_from_discounts: true }));
  });

  it("persists both exclusion settings and preserves older admin submissions", async () => {
    const query = {
      update: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: { id }, error: null }),
    };
    mock.getAdminContext.mockResolvedValue({ isAdmin: true, userId: id, supabase: { from: vi.fn().mockReturnValue(query) } });
    const form = productForm();

    await expect(updateProduct(state, form)).resolves.toMatchObject({ status: "success" });
    expect(query.update.mock.lastCall?.[0]).not.toHaveProperty("exclude_from_discounts");

    form.set("discountExclusionPresent", "1");
    form.set("excludeFromDiscounts", "on");
    await expect(updateProduct(state, form)).resolves.toMatchObject({ status: "success" });
    expect(query.update).toHaveBeenLastCalledWith(expect.objectContaining({
      exclude_from_discounts: true, category_id: id, stock_quantity: 9, is_active: true, price: 180,
    }));

    form.delete("excludeFromDiscounts");
    await expect(updateProduct(state, form)).resolves.toMatchObject({ status: "success" });
    expect(query.update).toHaveBeenLastCalledWith(expect.objectContaining({ exclude_from_discounts: false }));
  });

  it("duplicates only selected attributes into a hidden draft without inventory", async () => {
    const query = {
      insert: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: {
        name: "Манго", slug: "манго", category_id: id, subcategory_id: null,
        description: "", ingredients: ["манго"], organic: false, original_price: null, price: 180, weight: "50 г",
        exclude_from_discounts: true,
      }, error: null }),
      single: vi.fn().mockResolvedValue({ data: { id: newId }, error: null }),
    };
    mock.getAdminContext.mockResolvedValue({ isAdmin: true, userId: id, supabase: { from: vi.fn().mockReturnValue(query) } });
    await expect(duplicateProductDraft(state, payload({ productId: id }))).rejects.toThrow(`redirect:/admin/products/${newId}`);
    expect(query.insert).toHaveBeenCalledWith(expect.objectContaining({
      name: "Манго (копія)", slug: expect.stringMatching(/^product-copy-/), price: 180,
      stock_quantity: 0, in_stock: false, is_active: false, is_popular: false, exclude_from_discounts: true,
    }));
  });
});
