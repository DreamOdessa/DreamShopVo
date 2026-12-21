import { expect, test } from "@playwright/test";

import { authenticateAsFixtureBuyer } from "./authenticated-fixture";

const mango = {
  id: "22222222-2222-4222-8222-222222222222",
  imageObjectKey: null,
  inStock: true,
  name: "Мангові чипси",
  price: 180,
  quantity: 1,
  slug: "mango-chips",
  stockQuantity: 9,
};

test("the header opens a sidebar without leaving the page and restores keyboard focus", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/catalog");
  const headerCart = page.getByRole("banner").getByRole("link", { name: /^Кошик/ });
  await headerCart.focus();
  await page.keyboard.press("Enter");
  const cart = page.getByRole("dialog", { name: "Кошик", exact: true });
  const close = cart.getByRole("button", { name: "Закрити кошик" });
  const full = cart.getByRole("link", { name: "Відкрити повний кошик" });
  await expect(page).toHaveURL(/\/catalog$/);
  await expect(cart.getByText("Кошик порожній")).toBeVisible();
  await expect(close).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(full).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(cart).not.toBeVisible();
  await expect(headerCart).toBeFocused();
  await headerCart.click();
  await expect(cart).toBeVisible();
  await page.mouse.click(50, 120);
  await expect(cart).not.toBeVisible();
  await expect(headerCart).toBeFocused();
  await headerCart.click();
  await full.click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByRole("heading", { name: "Кошик порожній" })).toBeVisible();
});

test("mobile cart drawer edits shared quantities, supports undo and advances to checkout", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await authenticateAsFixtureBuyer(context);
  await page.addInitScript((item) => {
    if (!sessionStorage.getItem("drawer-cart-seeded")) {
      localStorage.setItem("dreamshop_cart_v1", JSON.stringify([item]));
      sessionStorage.setItem("drawer-cart-seeded", "yes");
    }
  }, mango);
  await page.goto("/catalog");
  const headerCart = page.getByRole("banner").getByRole("link", { name: /^Кошик/ });
  await headerCart.click();
  const cart = page.getByRole("dialog", { name: "Кошик", exact: true });
  const checkout = cart.getByRole("link", { name: "До оформлення" });
  await expect(checkout).toBeVisible();
  await cart.getByRole("button", { name: /^Збільшити кількість/ }).click();
  await expect(cart.locator("output")).toHaveText("2");
  await cart.getByRole("button", { name: "Видалити Мангові чипси" }).click();
  await expect(cart.getByText("Кошик порожній")).toBeVisible();
  await cart.getByRole("button", { name: "Повернути до кошика" }).click();
  await expect(cart.locator("output")).toHaveText("2");
  await checkout.click();
  await expect(page).toHaveURL(/\/checkout(?:\?|$)/);
  await expect(page.getByRole("heading", { level: 1, name: "Оформлення замовлення" })).toBeVisible();
});
