import { expect, test } from "@playwright/test";

test("record home artwork as the next section covers it", async ({ browser, baseURL }) => {
  const dir = process.env.HERO_CAPTURE;
  test.skip(!dir);
  const viewport = { width: 1180, height: 740 };
  const context = await browser.newContext({ baseURL, viewport, recordVideo: { dir: dir!, size: viewport } });
  const page = await context.newPage();
  const video = page.video()!;
  try {
    await page.goto("/");
    const hero = page.locator(".store-home-hero");
    await expect(hero.getByRole("heading", { level: 1 })).toBeVisible();
    await page.evaluate(async () => { await document.fonts.ready; });
    await page.waitForTimeout(700);
    await page.screenshot({path: `${dir}/DreamShop-home-top.png`});
    await page.evaluate(() => window.scrollTo({top: document.querySelector(".store-home-hero")!.getBoundingClientRect().bottom + 78, behavior: "smooth"}));
    await page.waitForTimeout(850);
    await page.screenshot({path: `${dir}/DreamShop-home-next.png`});
  } finally {
    await context.close();
  }
  await video.saveAs(`${dir}/DreamShop-home-parallax.webm`);
});
