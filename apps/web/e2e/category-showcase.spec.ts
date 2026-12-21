import { expect, test } from "@playwright/test";

test("category motifs and links stay distinct while outgoing decoration uses its offsets", async ({ page }) => {
  await page.goto("/");
  const showcase = page.getByRole("region", { name: "Добірка категорій" });
  const active = showcase.locator("[data-showcase-scene].is-active");
  await expect(active).toHaveAttribute("data-composition", "chips");
  await expect(active.getByRole("heading", { name: "Фруктові чипси" })).toBeVisible();

  // Pin motions at their starting point so this checks both layers even
  // if the test browser takes more than a few frames to inspect the scene.
  await page.addStyleTag({ content: "[data-showcase-scene] * { animation-play-state: paused !important; }" });
  const captured = await showcase.evaluate((element) => new Promise<{
    oldHidden: string | null; exitX: string; exitY: string;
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
        exitX: styles.getPropertyValue("--orange-decoration-exit-x").trim(),
        exitY: styles.getPropertyValue("--orange-decoration-exit-y").trim(),
        duration: styles.animationDuration,
        direction: element.getAttribute("data-direction"),
      });
    });
    observer.observe(element, { childList: true, attributes: true, subtree: true });
    element.querySelector<HTMLButtonElement>('button[aria-label="Наступна категорія"]')?.click();
  }));
  expect(captured).toEqual({ oldHidden: "true", exitX: "-58vw", exitY: "-42vh", duration: "0.12s", direction: "next" });
  await expect(active).toHaveAttribute("data-composition", "syrups");
  await expect(showcase.getByRole("link", { name: "Перейти до категорії Сиропи" })).toHaveAttribute("href", "/catalog/syrups");
  await expect(showcase.locator("[data-motion-phase=leaving]")).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(active.locator(".orange-category-showcase-decoration:visible")).toHaveCount(4);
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
  await expect(active.locator(".orange-category-showcase-decoration:visible")).toHaveCount(0);
  await expect(active.getByRole("heading", { name: "Сиропи" })).toHaveCSS("animation-name", "none");
});
