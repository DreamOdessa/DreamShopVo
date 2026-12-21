import { expect, test } from "@playwright/test";

test("category motifs and links stay distinct while outgoing decoration stays clipped", async ({ page }) => {
  await page.goto("/");
  const showcase = page.getByRole("region", { name: "Добірка категорій" });
  const active = showcase.locator("[data-showcase-scene].is-active");
  await expect(active).toHaveAttribute("data-composition", "chips");
  await expect(active.getByRole("heading", { name: "Фруктові чипси" })).toBeVisible();

  // Pin motions at their starting point so this checks both layers even
  // if the test browser takes more than a few frames to inspect the scene.
  await page.addStyleTag({ content: "[data-showcase-scene] * { animation-play-state: paused !important; }" });
  const captured = await showcase.evaluate((element) => new Promise<{
    oldHidden: string | null; clip: string; pointer: string;
    duration: string; direction: string | null;
  }>((resolve) => {
    const observer = new MutationObserver(() => {
      const leaving = element.querySelector("[data-motion-phase=leaving]");
      const accent = leaving?.querySelector(".orange-category-showcase-decoration");
      if (!leaving || !accent) return;
      observer.disconnect();
      const styles = getComputedStyle(accent);
      resolve({
        oldHidden: leaving.getAttribute("aria-hidden"),
        clip: getComputedStyle(accent.parentElement!).clipPath,
        pointer: styles.pointerEvents,
        duration: styles.animationDuration,
        direction: element.getAttribute("data-direction"),
      });
    });
    observer.observe(element, { childList: true, attributes: true, subtree: true });
    element.querySelector<HTMLButtonElement>('button[aria-label="Наступна категорія"]')?.click();
  }));
  expect(captured).toMatchObject({ oldHidden: "true", pointer: "none", duration: "0.12s", direction: "next" });
  expect(captured.clip).toMatch(/^inset\(/);
  await expect(active).toHaveAttribute("data-composition", "syrups");
  await expect(showcase.getByRole("link", { name: "Перейти до категорії Сиропи" })).toHaveAttribute("href", "/catalog/syrups");
  await expect(showcase.locator("[data-motion-phase=leaving]")).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(active.locator(".orange-category-showcase-decoration:visible")).toHaveCount(6);
});

test("reduced-motion category change updates immediately without retaining an outgoing scene", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const showcase = page.getByRole("region", { name: "Добірка категорій" });
  const active = showcase.locator("[data-showcase-scene].is-active");
  await showcase.getByRole("button", { name: "Наступна категорія" }).click();
  await expect(active).toHaveAttribute("data-composition", "syrups");
  await expect(active).toHaveAttribute("data-motion-phase", "still");
  await expect(showcase.locator("[data-showcase-scene]")).toHaveCount(1);
  const samples = active.locator(".orange-category-showcase-decoration:visible");
  await expect(samples).toHaveCount(6);
  await expect(samples.first()).toHaveCSS("animation-name", "none");
  await expect(active.getByRole("heading", { name: "Сиропи" })).toHaveCSS("animation-name", "none");
});

for (const width of [390, 1440]) {
  test(`native page scroll pins all seven scenes in both directions at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    const section = page.locator("#home-categories:visible");
    const active = section.locator(".is-active[data-composition]");
    const scenes = ["chips", "syrups", "powders", "sweets", "flowers", "tea", "garnish"];
    const { start, distance } = await section.evaluate(el => ({
      start: el.parentElement!.getBoundingClientRect().top + scrollY,
      distance: el.parentElement!.offsetHeight - el.getBoundingClientRect().height,
    }));
    expect(distance).toBeGreaterThan(0);
    for (const i of [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1, 0]) {
      await page.evaluate(top => window.scrollTo({ top, behavior: "instant" }), start + i * distance / 6);
      await expect(active).toHaveAttribute("data-composition", scenes[i]);
      expect(Math.abs((await section.boundingBox())!.y)).toBeLessThan(2);
    }
    await page.evaluate(top => window.scrollTo({ top, behavior: "instant" }), start + distance + 150);
    await expect(page.locator("#home-products:visible")).toBeInViewport();
  });
}
