import { expect, test } from "@playwright/test";

import { authenticateAsFixtureAdmin } from "./authenticated-fixture";

test.skip(process.env.DREAMSHOP_PROMOTIONS_ENABLED !== "true" || process.env.DREAMSHOP_BUNDLES_ENABLED !== "true", "Requires the legacy bundle fixture");

test("bundle, invalid code, accepted quote and order confirmation", async ({ context, page }) => {
  await authenticateAsFixtureAdmin(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/offers");
  await expect(page.getByRole("heading", { name: "Разом дешевше" })).toBeVisible();
  const addBundle = page.getByRole("button", { name: "Додати набір до кошика" });
  await expect(addBundle).toBeEnabled();
  await addBundle.click();
  await expect(page.getByRole("button", { name: "Набір у кошику" })).toBeDisabled();

  await page.goto("/checkout");
  const submit = page.getByRole("button", { name: "Підтвердити замовлення" });
  await expect(submit).toBeEnabled();
  await expect(page.getByText("Тестова добірка", { exact: true })).toBeVisible();
  await expect(page.getByText("Мангові чипси × 1")).toBeVisible();
  await expect(page.getByText("Сироп Жасмин × 1")).toBeVisible();

  const code = page.getByLabel("Промокод (необов’язково)");
  await code.fill("NO-SUCH-CODE");
  await page.getByRole("button", { name: "Застосувати" }).click();
  await expect(page.locator(".checkout-promotion").getByRole("alert")).toContainText("Промокод недійсний");
  await expect(submit).toBeDisabled();

  await code.fill("fixture25");
  await page.getByRole("button", { name: "Застосувати" }).click();
  await expect(page.getByText("Тестовий промокод", { exact: true })).toBeVisible();
  await expect(page.locator(".cart-summary-total")).toContainText("251,25");
  await expect(submit).toBeEnabled();
  if (!(await page.getByLabel("Прізвище").inputValue())) {
    await page.getByLabel("Прізвище").fill("Тестова");
  }
  await submit.click();
  await page.waitForURL("**/orders/a1515151-1515-4515-8515-151515151515");
  await expect(page.getByRole("heading", { name: "Дякуємо, замовлення прийнято" })).toBeVisible();
  await expect(page.getByText(/251,25/).first()).toBeVisible();
});

test("public guest cannot open the promotion editor", async ({ page }) => {
  await page.goto("/admin/promotions");
  await expect(page).toHaveURL(/\/auth(?:\?|$)/);
});

test("administrator sees explicit draft-only creation", async ({ context, page }) => {
  await authenticateAsFixtureAdmin(context);
  await page.goto("/admin/promotions");
  await expect(page.getByRole("heading", { name: "Акції та добірки" })).toBeVisible();
  const creation = page.getByRole("region", { name: "Нова акція", exact: true });
  await expect(creation.getByRole("button", { name: "Зберегти чернетку" })).toBeVisible();
  await creation.getByRole("combobox", { name: /Тип акції/ }).selectOption("bundle");
  await expect(creation.getByRole("combobox", { name: /Товар 2/ })).toBeVisible();
});
