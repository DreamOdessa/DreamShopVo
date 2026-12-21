import { expect, test } from "@playwright/test";
import { authenticateAsFixtureBuyer } from "./authenticated-fixture";

test("mobile sign-in, registration and recovery have readable controls", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/auth");
  const email = page.getByRole("textbox", { name: /email/i });
  await expect(email).toHaveCSS("font-size", "16px");
  for (const link of ["Вхід", "Реєстрація"]) {
    const target = page.getByRole("link", { name: link, exact: true });
    expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await page.getByRole("link", { name: "Реєстрація", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Створіть акаунт" })).toBeVisible();
  await page.goto("/auth/forgot-password");
  await expect(page.getByRole("textbox", { name: /email/i })).toHaveCSS("font-size", "16px");
});

test("storefront not-found offers a usable return to the catalog", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/product/ux-missing-fixture-item");
  const region = page.getByRole("region", { name: "Сторінку не знайдено" });
  const action = region.getByRole("link", { name: "До каталогу", exact: true });
  expect((await action.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await action.click();
  await expect(page).toHaveURL(/\/catalog$/);
});

test("mobile account and wishlist remain reachable without horizontal overflow", async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await authenticateAsFixtureBuyer(context);
  await page.goto("/account");
  const logout = page.getByRole("button", { name: "Вийти" });
  await expect(logout).toBeInViewport();
  // Length stress test only: do not edit a profile, even in the fixture.
  await page.locator("#account-title:visible").evaluate((heading) => {
    heading.textContent = "Вітаємо, " + "ДовгеІмʼя".repeat(9);
  });
  await page.locator(".account-details dd").first().evaluate((email) => {
    email.textContent = "long-address".repeat(9) + "@fixture.invalid";
  });
  const heading = await page.locator("#account-title:visible").boundingBox();
  expect(heading!.x + heading!.width).toBeLessThanOrEqual(320);
  const bounds = await logout.boundingBox();
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
  await page.goto("/wishlist");
  await expect(page.getByRole("heading", { name: "Обране", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
