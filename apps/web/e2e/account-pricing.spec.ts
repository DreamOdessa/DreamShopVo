import { expect, test } from "@playwright/test";

import { authenticateAsFixtureBuyer } from "./authenticated-fixture";

test.skip(process.env.DREAMSHOP_BUNDLES_ENABLED === "true", "Tests normal storefront pricing with legacy bundles off");

test("shows savings privately and keeps excluded items at full price through checkout", async ({ browser, page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await authenticateAsFixtureBuyer(context);
  await page.addInitScript(() => {
    if (sessionStorage.getItem("account-price-fixture")) return;
    localStorage.setItem("dreamshop_cart_v1", JSON.stringify([
      { id: "22222222-2222-4222-8222-222222222222", name: "Мангові чипси", slug: "mango-chips", price: 180,
        imageObjectKey: null, quantity: 1, inStock: true, stockQuantity: 9 },
      { id: "77777777-7777-4777-8777-777777777777", name: "Сироп Жасмин", slug: "syrup-жасмин", price: 155,
        imageObjectKey: null, quantity: 1, inStock: true, stockQuantity: 7 },
    ]));
    sessionStorage.setItem("account-price-fixture", "yes");
  });
  await page.goto("/catalog");
  const card = page.locator(".product-card").filter({ has: page.getByRole("heading", { name: "Мангові чипси", exact: true }) });
  const syrup = page.locator(".product-card").filter({ has: page.getByRole("heading", { name: "Сироп Жасмин", exact: true }) });
  await expect(card.locator(".product-card-price-row strong")).toContainText("167,40");
  await expect(card.locator("del")).toContainText("180");
  await expect(syrup.locator(".product-card-price-row strong")).toContainText("155");
  await expect(syrup.locator("del")).toHaveCount(0);

  const guest = await browser.newPage();
  try {
    await guest.goto(page.url());
    const guestCard = guest.locator(".product-card").filter({ has: guest.getByRole("heading", { name: "Мангові чипси", exact: true }) });
    await expect(guestCard.locator(".product-card-price-row strong")).toContainText("180");
    await expect(guestCard.locator("del")).toContainText("220");
    await expect(guest.getByText(/167,40/)).toHaveCount(0);
  } finally {
    await guest.close();
  }

  await card.getByRole("link", { name: "Мангові чипси" }).click();
  await expect(page.locator(".product-detail-price strong")).toContainText("167,40");
  await expect(page.locator(".product-detail-price del")).toContainText("180");
  await page.getByRole("banner").getByRole("link", { name: /^Кошик/ }).click();
  const drawer = page.getByRole("dialog", { name: "Кошик", exact: true });
  await expect(drawer.getByText(/322,40/)).toBeVisible();
  await drawer.getByRole("link", { name: "Відкрити повний кошик" }).click();
  await expect(page.locator(".cart-summary-total")).toContainText("322,40");
  await page.goto("/checkout");
  await expect(page.locator(".cart-summary-total")).toContainText("322,40");
  await expect(page.getByRole("button", { name: "Підтвердити замовлення" })).toBeEnabled();
});
