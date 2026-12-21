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

test("the paused loyalty program is hidden even on an administrator account", async ({ page, context }) => {
  await authenticateAsFixtureAdmin(context);
  await page.goto("/admin/loyalty");
  await expect(page).toHaveURL(/\/admin\/customers$/);
  await expect(page.getByRole("link", { name: "Програма лояльності" })).toHaveCount(0);
});
