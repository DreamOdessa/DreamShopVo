import { expect, test } from "@playwright/test";
import { authenticateAsFixtureAdmin } from "./authenticated-fixture";

const mode = process.env.MOCK_ACCOUNT_CLOCK_MODE;

test("account recovers after a transient upstream clock error", async ({ context, page }) => {
  test.skip(mode !== "once", "Run with the transient account clock fixture");
  await authenticateAsFixtureAdmin(context);
  await page.goto("/account", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /Вітаємо/, level: 1 })).toBeVisible({ timeout: 12000 });
  await expect(page).toHaveURL(/\/account$/);
});

test("persistent upstream clock error directs a page refresh, not another sign-in", async ({ context, page }) => {
  test.skip(mode !== "persistent", "Run with the persistent account clock fixture");
  await authenticateAsFixtureAdmin(context);
  await page.goto("/account?orders=active", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Не вдалося підтвердити сеанс", level: 1 })).toBeVisible({ timeout: 12000 });
  await expect(page.getByRole("link", { name: "Оновити сторінку" })).toHaveAttribute("href", "/account?orders=active");
  await expect(page.getByRole("link", { name: "Увійти повторно" })).toHaveCount(0);
});
