import { expect, test } from "@playwright/test";

test("capture the real cart drawer entrance and return", async ({ browser, baseURL }) => {
  const dir = process.env.CART_GLASS_CAPTURE;
  test.skip(!dir, "Set CART_GLASS_CAPTURE to the preview output directory");
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 1040, height: 700 },
    recordVideo: {dir: dir!, size: {width:1040,height:700}},
  });
  const page = await context.newPage();
  const video = page.video()!;
  try {
    // Use the same local fixture image without going through Next's private-IP image guard.
    await page.route("**/_next/image?**", async (route) => {
      const image = new URL(route.request().url()).searchParams.get("url") ?? "";
      const match = image.match(/\/media\/fixture\/(chips(?:-2)?\.webp)$/);
      if (!match) return route.continue();
      await route.fulfill({ path: `public/showcase/orange/${match[1]}`, contentType: "image/webp" });
    });
    await page.addInitScript(() => {
      localStorage.setItem("dreamshop_cart_v1", JSON.stringify([{
        id: "22222222-2222-4222-8222-222222222222", imageObjectKey: "fixture/chips.webp",
        inStock: true, name: "Мангові чипси", price: 180, quantity: 1,
        slug: "mango-chips", stockQuantity: 9,
      }]));
    });
    await page.goto("/catalog");
    const trigger = page.getByRole("banner").getByRole("link", {name:/^Кошик/});
    await expect(trigger).toHaveAccessibleName(/товарів: 1/);
    await page.waitForTimeout(350);
    await trigger.click();
    const drawer = page.getByRole("dialog", {name:"Кошик", exact:true});
    await expect(drawer.getByRole("link",{name:"Мангові чипси"})).toBeVisible();
    await page.waitForTimeout(1000);
    await page.screenshot({path:`${dir}/DreamShop-cart-open.png`});
    await drawer.getByRole("button",{name:"Закрити кошик"}).click();
    await expect(drawer).toHaveCount(0);
    await page.waitForTimeout(300);
  } finally {
    await context.close();
  }
  await video.saveAs(`${dir}/DreamShop-cart-motion.webm`);
});
