import { expect, test } from "@playwright/test";

for (const viewport of [{ width: 1360, height: 850 }, { width: 390, height: 760 }]) {
  test(`the logo scrolls above fixed home artwork at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const hero = page.getByRole("region", { name: /Фруктові чипси/ });
    const art = hero.locator(".store-home-hero-backdrop");
    const heading = hero.getByRole("heading", { level: 1 });
    const jump = hero.getByRole("link", { name: "Популярні товари", exact: true });
    await expect(jump).toBeVisible();
    await expect(hero.locator("xpath=following-sibling::*[1]")).toHaveAttribute("aria-label", "Добірка категорій");
    await expect(hero.getByRole("link", { name: "До каталогу", exact: true })).toHaveCount(0);
    await expect(hero).toHaveCSS("clip-path", "inset(0px)");
    await expect(art).toHaveCSS("position", "fixed");
    await expect(art).toHaveCSS("background-image", /^url\([^)]*background-first\.jpg[^)]*\)$/);
    await expect(art).toHaveCSS("filter", "none");
    await expect.poll(async () => (await art.boundingBox())?.y).toBe(0);
    const y = (await heading.boundingBox())!.y;
    await page.evaluate(() => window.scrollTo({ top: 220, behavior: "instant" }));
    await expect.poll(async () => (await heading.boundingBox())!.y).toBeCloseTo(y - 220, 0);
    expect((await art.boundingBox())!.y).toBe(0);
    const heroBottom = (await hero.boundingBox())!.y + (await hero.boundingBox())!.height;
    expect(heroBottom).toBeLessThan(viewport.height);
    await jump.click();
    await expect(page).toHaveURL(/#home-products$/);
    await expect(page.getByRole("heading", { name: "Популярні товари" })).toBeInViewport();
  });
}

test("home artwork scrolls normally when motion is reduced", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const art = page.locator(".store-home-hero-backdrop");
  await expect(art).toHaveCSS("position", "absolute");
  const y = (await art.boundingBox())!.y;
  await page.evaluate(() => window.scrollTo({ top: 120, behavior: "instant" }));
  await expect.poll(async () => (await art.boundingBox())!.y).toBeCloseTo(y - 120, 0);
});
