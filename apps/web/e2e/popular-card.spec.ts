import { expect, test } from "@playwright/test";

test("the popular card frames the photo and clips the hover zoom", async ({ page }) => {
  await page.setViewportSize({ width: 1260, height: 900 });
  await page.goto("/#home-products");
  const card = page.locator("#home-products .product-card").first();
  const media = card.locator(".product-card-media");
  const photo = media.locator("img");
  await expect(photo).toBeVisible();
  await expect(photo).toHaveCSS("object-fit", "cover");
  await expect(photo).toHaveCSS("padding", "0px");
  await expect(media).toHaveCSS("overflow", "hidden");
  await expect(card).toHaveCSS("border-bottom-width", "1px");
  await expect(card.locator(".product-card-copy")).toHaveCSS("background-color", "rgb(226, 241, 239)");
  await expect(media.getByRole("heading", { name: "Мангові чипси" })).toBeVisible();
  await media.scrollIntoViewIfNeeded();
  const before = await media.boundingBox();
  await media.hover();
  await expect.poll(async () => (await photo.boundingBox())!.width).toBeGreaterThan(before!.width);
  expect(await media.boundingBox()).toEqual(before);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(photo).toHaveCSS("transform", "none");
  const output = process.env.POPULAR_CARD_CAPTURE;
  if (output) {
    await page.mouse.move(0, 0);
    await page.evaluate(async () => { await document.fonts.ready; });
    await expect.poll(() => photo.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await card.screenshot({ path: `${output}/DreamShop-popular-card-desktop.png` });
  }
});

test("popular card quantity and add to cart work on a narrow viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#home-products");
  const card = page.locator("#home-products .product-card").first();
  const buy = card.getByRole("button", { name: "Додати: Мангові чипси" });
  await expect(buy).toBeEnabled();
  const output = process.env.POPULAR_CARD_CAPTURE;
  if (output) await card.screenshot({path: `${output}/DreamShop-popular-card-mobile.png`});
  await card.getByRole("button", { name: "Збільшити кількість: Мангові чипси" }).click();
  await expect(card.locator("output")).toHaveText("2");
  await buy.click();
  await expect(card.getByRole("button", { name: "Додано до кошика: Мангові чипси" })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", {name:/^Кошик/})).toHaveAccessibleName(/товарів: 2/);
});

test.describe("touch photo controls for popular products", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("short arrows and a horizontal photo swipe both switch images", async ({ page }) => {
    await page.goto("/#home-products");
    const card = page.locator("#home-products .product-card").first();
    const photos = card.getByRole("group", { name: "Фотографії: Мангові чипси" });
    const next = photos.getByRole("button", { name: "Наступне фото" });
    await expect(next).toHaveCSS("height", "26px");
    expect((await photos.boundingBox())!.width).toBeLessThan(94);
    await next.tap();
    await expect(photos).toContainText("2 / 2");
    const photo = card.locator(".product-card-media img");
    await photo.evaluate((el) => {
      const target = el.parentElement!;
      const position = target.getBoundingClientRect();
      const start = new Touch({ identifier: 1, target, clientX: position.left + 117, clientY: position.top + 85 });
      const end = new Touch({ identifier: 1, target, clientX: position.left + 34, clientY: position.top + 85 });
      target.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [start], changedTouches: [start] }));
      target.dispatchEvent(new TouchEvent("touchend", { bubbles: true, changedTouches: [end] }));
    });
    await expect(photos).toContainText("1 / 2");
  });
});
