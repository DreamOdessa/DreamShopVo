import { expect, test } from "@playwright/test";

for (const width of [320, 390, 1440]) {
  test(`header search and navigation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({width, height: 850});
    await page.goto("/");
    const header = page.getByRole("banner");
    const toggle = header.getByRole("button", { name:"Відкрити пошук" });
    await expect(toggle).toBeVisible();
    const box = await toggle.boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    await expect(page.locator("main").getByRole("searchbox", {name:"Назва товару"})).toHaveCount(0);

    if (width === 1440) {
      for (const [label, url] of [["Рецепти та ідеї подачі","/recipes"], ["Для бізнесу","/wholesale"]]) {
        await expect(header.getByRole("link", {name:label})).toHaveAttribute("href",url);
      }
    } else {
      await header.getByRole("button", {name:"Відкрити меню"}).click();
      const menu = page.getByRole("dialog", {name:"DreamShop"});
      await expect(menu.getByRole("link", {name:"Рецепти та ідеї подачі"})).toHaveAttribute("href","/recipes");
      await expect(menu.getByRole("link", {name:"Для бізнесу"})).toHaveAttribute("href","/wholesale");
      if (width === 390 && process.env.DREAMSHOP_HEADER_CAPTURE) {
        await page.screenshot({path:`${process.env.DREAMSHOP_HEADER_CAPTURE}/DreamShop-header-mobile-menu.png`,animations:"disabled"});
      }
      await page.keyboard.press("Escape");
    }

    if (width === 1440 && process.env.DREAMSHOP_HEADER_CAPTURE) {
      await header.screenshot({path:`${process.env.DREAMSHOP_HEADER_CAPTURE}/DreamShop-header-closed.png`,animations:"disabled"});
    }
    await toggle.click();
    const search = header.getByRole("search", {name:"Пошук у шапці"});
    const input = search.getByRole("searchbox", {name:"Назва товару"});
    await expect(input).toBeFocused();
    const searchBox = await search.boundingBox();
    expect(searchBox!.x).toBeGreaterThanOrEqual(0);
    expect(searchBox!.x + searchBox!.width).toBeLessThanOrEqual(width);
    if (width !== 320 && process.env.DREAMSHOP_HEADER_CAPTURE) {
      await page.screenshot({
        path:`${process.env.DREAMSHOP_HEADER_CAPTURE}/DreamShop-header-open-${width}.png`,
        clip:{x:0,y:0,width,height:width===1440?240:200},
        animations:"disabled",
      });
    }
    await input.press("Escape");
    await expect(toggle).toBeFocused();
    await expect(search).toBeHidden();
    await toggle.click();
    await input.fill("манго");
    await expect(search.getByRole("link", {name:"Мангові чипси"})).toBeVisible();
    await input.press("Enter");
    await expect(page).toHaveURL(/\/catalog\?q=/);
    await expect(page.getByRole("heading",{name:"Результати пошуку"})).toBeVisible();
  });
}
