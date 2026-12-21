import { expect, test } from "@playwright/test";

import { authenticateAsFixtureAdmin } from "./authenticated-fixture";

test("loyalty settings are admin-only and customers do not see the default disabled program", async ({ page, context }) => {
  await page.goto("/admin/loyalty");
  await expect(page).toHaveURL(/\/auth/);
  await authenticateAsFixtureAdmin(context);
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "Особисті дані", level: 2 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Програма лояльності" })).toHaveCount(0);
});

test("an administrator can save approved loyalty tiers in the settings form", async ({ page, context }) => {
  await authenticateAsFixtureAdmin(context);
  await page.goto("/admin/loyalty");
  await expect(page.getByRole("heading", { name: "Програма лояльності" })).toBeVisible();
  const panel = page.getByRole("region", { name: "Налаштування рівнів" });
  const enabled = panel.getByRole("checkbox", { name: "Показувати програму покупцям" });
  await expect(enabled).not.toBeChecked();
  await panel.getByRole("button", { name: "Додати рівень" }).click();
  await panel.getByRole("textbox", { name: "Назва", exact: true }).fill("Тестовий рівень");
  await panel.getByRole("spinbutton", { name: "Мінімум доставлених замовлень" }).fill("3");
  await panel.getByRole("textbox", { name: "Переваги й умови" }).fill("Умови лише для тесту.");
  await enabled.check();
  await panel.getByRole("button", { name: "Зберегти програму" }).click();
  await expect(panel.getByRole("status")).toHaveText("Налаштування програми збережено.");
});
