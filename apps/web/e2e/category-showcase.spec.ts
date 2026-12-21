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

test("desktop wheel advances the centered showcase and releases at the last item", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const section = page.locator("#home-categories:visible");
  await section.evaluate(el => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 90, behavior: "instant" }));
  await expect(section).toHaveAttribute("data-in-view", "true");
  await page.mouse.move(720, 480);
  const before = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, 120);
  await expect(section.locator(".is-active[data-composition]")).toHaveAttribute("data-composition", "syrups");
  await page.waitForTimeout(600);
  await page.mouse.wheel(0, 120);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before);
});
