import { expect, test } from "@playwright/test";
import { authenticateAsFixtureAdmin } from "./authenticated-fixture";

for (const width of [320, 390, 768]) {
  test(`account and admin catalog fit the ${width}px viewport`, async ({ page, context }) => {
    await page.setViewportSize({width, height: 900});
    await authenticateAsFixtureAdmin(context);
    await page.goto("/account");
    const logout = page.getByRole("button", { name: "Вийти" });
    await expect(logout).toBeVisible();
    const logoutBounds = await logout.boundingBox();
    expect(logoutBounds).not.toBeNull();
    expect(logoutBounds!.x + logoutBounds!.width).toBeLessThanOrEqual(width);

    await page.goto("/admin");
    for (const section of ["Список категорій", "Список товарів"]) {
      const list = page.locator(`.admin-list[aria-label="${section}"]`);
      const row = list.locator(".admin-list-row").first();
      const title = row.locator("strong").first();
      await expect(title).toBeVisible();
      expect((await title.boundingBox())!.width).toBeGreaterThan(100);
      const actions = row.locator(".admin-list-actions");
      const bounds = await actions.boundingBox();
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
    }
  });
}
