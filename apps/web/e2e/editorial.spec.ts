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

test("build a wholesale draft locally and keep the pages keyboard-accessible", async ({ page, context, browserName }) => {
  if (browserName === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  }
  await page.goto("/wholesale");
  await expect(page.getByRole("heading", { name: "Для барів, ресторанів та опту" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Сиропи" })).toHaveAttribute("href", "/catalog/syrups?available=1");
  await page.getByLabel("Формат бізнесу").selectOption("Ресторан або кав’ярня");
  await page.getByLabel("Місто (необов’язково)").fill("Одеса");
  await page.getByLabel("Товари та обсяги").fill("Мангові чипси — 10 паковань");
  await page.getByRole("button", { name: "Підготувати текст" }).press("Enter");
  await expect(page).toHaveURL(/\/wholesale$/);
  await expect(page.getByLabel("Текст запиту")).toHaveValue(/Місто: Одеса\nПотрібні товари та обсяги:\nМангові чипси — 10 паковань/);
  await page.getByRole("button", { name: "Копіювати текст" }).press("Enter");
  if (browserName === "chromium") {
    await expect(page.getByRole("status")).toContainText("Чернетку скопійовано");
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboard).toContain("Ресторан або кав’ярня");
  } else {
    await expect(page.getByRole("status")).toHaveText(/Чернетку скопійовано|скопіюйте текст вручну/);
  }
  for (const path of ["/wholesale", "/recipes"]) {
    await page.goto(path);
    const audit = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(audit.violations.filter(({ impact }) => impact === "critical" || impact === "serious")).toEqual([]);
  }
});
