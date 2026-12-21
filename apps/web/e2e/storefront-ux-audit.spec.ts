import { expect, test } from "@playwright/test";

test("catalog shows a single mobile category strip and clears one filter at a time", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/catalog?q=манго&available=1&max=200&sort=price-asc");

  const nav = page.getByRole("navigation", { name: "Категорії товарів" });
  await expect(nav).toBeVisible();
  await expect(page.getByRole("heading", { name: "Категорії", exact: true })).toHaveCount(0);
  const filters = page.locator(".catalog-filter-disclosure:visible");
  await expect(filters).not.toHaveAttribute("open", "");
  await expect(filters.locator("summary")).toContainText("2");

  const applied = page.locator(".catalog-applied-filters");
  await expect(applied.getByRole("listitem")).toHaveCount(4);
  await applied.getByRole("link", { name: "Прибрати фільтр: Тільки в наявності" }).click();
  await expect(applied.getByRole("listitem")).toHaveCount(3);
  const query = new URL(page.url()).searchParams;
  expect(query.has("available")).toBe(false);
  expect(query.get("q")).toBe("манго");
  expect(query.get("max")).toBe("200");
  expect(query.get("sort")).toBe("price-asc");
  await expect(filters.locator("summary")).toContainText("1");
  await expect(page.getByRole("link", { name: "Мангові чипси", exact: true })).toBeVisible();
});

test("mobile home keeps showcase decoration out of the action layer, including reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const feature = page.getByRole("region", { name: "Добірка категорій" });
  await feature.scrollIntoViewIfNeeded();
  const skip = feature.getByRole("link", { name: "До товарів" });
  await feature.getByRole("button", { name: "Наступна категорія" }).click();
  const layer = feature.locator("[data-motion-phase=entering] [class*=accentLane]");
  await expect(layer).toHaveCSS("pointer-events", "none");
  await expect(layer).toHaveCSS("clip-path", "inset(40% 0px 24%)");
  await skip.click();
  await expect(page).toHaveURL(/#home-products$/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await feature.scrollIntoViewIfNeeded();
  await feature.getByRole("button", { name: "Попередня категорія" }).click();
  await expect(feature.locator("[data-motion-phase=leaving]")).toHaveCount(0);
});

test("product uses a full-size quantity control, stable photo stage and one stock message", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/product/mango-chips");
  const product = page.locator(".product-detail-copy");
  const increment = product.getByRole("button", { name: "Збільшити кількість", exact: true });
  await expect(increment).toBeEnabled();
  const button = await increment.boundingBox();
  expect(Math.min(button?.width ?? 0, button?.height ?? 0)).toBeGreaterThanOrEqual(44);
  await expect(product.getByText("Можна додати до 9 шт.")).toBeVisible();
  const stage = page.locator("[data-product-hero=mango-chips]:visible");
  const before = await stage.boundingBox();
  await stage.getByRole("button", { name: "Наступне фото", exact: true }).click();
  await expect(stage.getByText("2 / 2")).toBeVisible();
  expect((await stage.boundingBox())!.height).toBeCloseTo(before!.height, 2);
  await product.locator("summary").getByText("Доставка та оплата", { exact: true }).click();
  await expect(product.getByRole("link", { name: "Умови доставки й оплати" })).toHaveAttribute("href", "/delivery");

  await page.goto("/product/strawberry-chips");
  await expect(product.getByText("Немає в наявності", { exact: true })).toHaveCount(1);
  await expect(product.getByRole("button", { name: "Збільшити кількість", exact: true })).toHaveCount(0);
  await expect(page.locator("[data-product-hero=strawberry-chips]").getByText("Фото готується")).toBeVisible();
});
