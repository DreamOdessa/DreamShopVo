import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("browse the recipe menu, open a recipe and add its linked products on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/catalog");
  await page.getByRole("contentinfo").getByRole("link", { name: "Рецепти та подача" }).click();
  await expect(page.getByRole("heading", { name: "Рецепти та ідеї подачі" })).toBeVisible();
  const menuCard = page.getByRole("article", { name: "Холодний чай із манго" });
  await expect(menuCard.getByRole("heading", { name: "Інгредієнти" })).toHaveCount(0);
  await expect(menuCard.getByRole("link", { name: "Холодний чай із манго" })).toHaveAttribute("href", "/recipes/mango-iced-tea");
  await menuCard.getByRole("link", { name: "Холодний чай із манго" }).click();
  await expect(page).toHaveURL(/\/recipes\/mango-iced-tea$/);
  const recipe = page.getByRole("article", { name: "Холодний чай із манго" });
  await expect(recipe.getByRole("heading", { name: "Інгредієнти" })).toBeVisible();
  await expect(recipe.getByRole("heading", { name: "Приготування" })).toBeVisible();
  await expect(recipe.getByRole("link", { name: "Фруктові чипси" })).toHaveAttribute("href", "/catalog/fruit-chips?available=1");
  await expect(recipe.getByRole("link", { name: "Мангові чипси" })).toHaveAttribute("href", "/product/mango-chips");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await recipe.getByRole("button", { name: "Додати всі доступні інгредієнти" }).click();
  await expect(recipe.getByRole("status")).toHaveText("Усі товари з рецепта додано до кошика.");
  await recipe.getByRole("link", { name: "Перейти до кошика" }).click();
  await expect(page.getByRole("link", { name: "Мангові чипси" })).toBeVisible();
});

test("business page asks guests to sign in and keeps editorial pages accessible", async ({ page }) => {
  await page.goto("/wholesale");
  await expect(page.getByRole("heading", { name: "Співпраця для бізнесу" })).toBeVisible();
  await expect(page.getByText("Заповніть анкету.", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ресторани й кав’ярні" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Увійти до акаунта" })).toHaveAttribute("href", "/auth?next=%2Fwholesale");
  await expect(page.getByRole("button", { name: "Надіслати заявку" })).toHaveCount(0);
  for (const path of ["/wholesale", "/recipes"]) {
    await page.goto(path);
    const audit = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(audit.violations.filter(({ impact }) => impact === "critical" || impact === "serious")).toEqual([]);
  }
});
