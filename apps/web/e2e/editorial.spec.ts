import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("read a recipe on mobile and follow a catalog or product link", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/catalog");
  await page.getByRole("contentinfo").getByRole("link", { name: "Рецепти та подача" }).click();
  await expect(page.getByRole("heading", { name: "Рецепти та ідеї подачі" })).toBeVisible();
  await page.getByRole("navigation", { name: "До рецепта" }).getByRole("link", { name: "Холодний чай із манго" }).click();
  await expect(page).toHaveURL(/#mango-iced-tea$/);
  const recipe = page.getByRole("article", { name: "Холодний чай із манго" });
  await expect(recipe.getByRole("heading", { name: "Інгредієнти" })).toBeVisible();
  await expect(recipe.getByRole("link", { name: "Фруктові чипси" })).toHaveAttribute("href", "/catalog/fruit-chips?available=1");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await recipe.getByRole("link", { name: "Мангові чипси" }).click();
  await expect(page).toHaveURL(/\/product\/mango-chips$/);
});

test("business page asks guests to sign in and keeps editorial pages accessible", async ({ page }) => {
  await page.goto("/wholesale");
  await expect(page.getByRole("heading", { name: "Для барів, ресторанів та опту" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Сиропи" })).toHaveAttribute("href", "/catalog/syrups?available=1");
  await expect(page.getByRole("link", { name: "Увійти до акаунта" })).toHaveAttribute("href", "/auth?next=%2Fwholesale");
  await expect(page.getByRole("button", { name: "Надіслати заявку" })).toHaveCount(0);
  for (const path of ["/wholesale", "/recipes"]) {
    await page.goto(path);
    const audit = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(audit.violations.filter(({ impact }) => impact === "critical" || impact === "serious")).toEqual([]);
  }
});
