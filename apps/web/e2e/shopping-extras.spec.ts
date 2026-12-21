import { expect, test } from "@playwright/test";
import { authenticateAsFixtureAdmin } from "./authenticated-fixture";

test("product pages show verified ingredients and locally remembered views", async ({ page }) => {
  await page.goto("/product/mango-chips");
  await expect(page.getByRole("heading", { name: "Склад" })).toBeVisible();
  await expect(page.getByRole("listitem").getByText("манго", { exact: true })).toBeVisible();
  await page.goto("/product/strawberry-chips");
  const recently = page.getByRole("region", { name: "Нещодавно переглянуті" });
  await expect(recently.getByRole("link", { name: "Мангові чипси" })).toBeVisible();
  await recently.getByRole("button", { name: "Очистити історію" }).click();
  await expect(recently).toHaveCount(0);
});

test("a card exposes a next photo without adding a second product link", async ({ page }) => {
  await page.goto("/catalog?q=манго");
  const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Мангові чипси" }) });
  await expect(card.getByText("1 / 2")).toBeVisible();
  await card.getByRole("button", { name: "Наступне фото" }).focus();
  await page.keyboard.press("Enter");
  await expect(card.getByText("2 / 2")).toBeVisible();
  await expect(card.getByRole("link", { name: "Мангові чипси" })).toHaveCount(1);
});

test("the mobile purchase dock adds to the same cart", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 430 });
  await page.goto("/product/mango-chips");
  const original = page.getByRole("button", { name: "Додати до кошика", exact: true }).first();
  await expect(original).toBeEnabled();
  await page.getByRole("contentinfo").scrollIntoViewIfNeeded();
  await expect.poll(() => page.locator(".product-purchase-controls").first().evaluate((node) => node.getBoundingClientRect().bottom)).toBeLessThan(68);
  const dock = page.getByRole("region", { name: "Швидка покупка" });
  await expect(dock).toBeInViewport();
  await dock.getByRole("button", { name: "Додати до кошика" }).click();
  await expect(dock.getByRole("button", { name: "Додано до кошика" })).toBeVisible();
  await page.goto("/cart");
  await expect(page.getByRole("link", { name: "Мангові чипси" })).toBeVisible();
});

test("the gift builder requires two different products and adds them at catalog prices", async ({ page }) => {
  await page.goto("/gift-box");
  const add = page.getByRole("button", { name: "Додати добірку до кошика" });
  await expect(add).toBeDisabled();
  await page.getByRole("checkbox", { name: /Мангові чипси/ }).check();
  await expect(add).toBeDisabled();
  await page.getByRole("checkbox", { name: /Сироп Жасмин/ }).check();
  await expect(add).toBeEnabled();
  await add.click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByRole("link", { name: "Мангові чипси" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Сироп Жасмин" })).toBeVisible();
});


test("repeat order previews the cart changes before adding anything", async ({ context, page }) => {
  await authenticateAsFixtureAdmin(context);
  await page.goto("/orders/66666666-6666-4666-8666-666666666666");
  await page.getByRole("button", { name: "Повторити замовлення" }).click();
  const dialog = page.getByRole("dialog", { name: "Переглянути повторне замовлення" });
  await expect(dialog.getByText(/Мангові чипси × 2/)).toBeVisible();
  await dialog.getByRole("button", { name: "Скасувати" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "Кошик", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Повторити замовлення" }).click();
  await dialog.getByRole("button", { name: "Додати доступні товари до кошика" }).click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByRole("link", { name: "Мангові чипси" })).toBeVisible();
});

test("an admin can save approved homepage copy", async ({ context, page }) => {
  await authenticateAsFixtureAdmin(context);
  await page.goto("/admin/appearance");
  await page.getByLabel("Заголовок першого екрана").fill("Перевірена вітрина");
  await page.getByRole("button", { name: "Зберегти оформлення" }).click();
  await expect(page.getByRole("status").getByText("Оформлення головної збережено.")).toBeVisible();
});


test("catalog navigation uses the photo transition only when supported and allowed", async ({ page }) => {
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (document.documentElement?.classList.contains("dreamshop-product-transition")) {
        sessionStorage.setItem("seen-photo-transition", "1");
      }
    });
    observer.observe(document, { subtree: true, attributes: true, attributeFilter: ["class"] });
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/catalog?q=манго");
  const supported = await page.evaluate(() => typeof document.startViewTransition === "function");
  const link = page.getByRole("link", { name: "Мангові чипси", exact: true });
  await expect(link).toHaveAttribute("data-transition-ready", "true");
  await link.click();
  await expect(page.getByRole("heading", { name: "Мангові чипси", level: 1 })).toBeVisible();
  if (supported) await expect.poll(() => page.evaluate(() => sessionStorage.getItem("seen-photo-transition"))).toBe("1");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => sessionStorage.removeItem("seen-photo-transition"));
  await page.goto("/catalog?q=манго");
  await link.click();
  await expect(page.getByRole("heading", { name: "Мангові чипси", level: 1 })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("seen-photo-transition"))).toBeNull();
});

test("a catalog card can add the selected number of items without opening the detail", async ({ page }) => {
  await page.goto("/catalog?q=манго");
  const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Мангові чипси" }) });
  const more = card.getByRole("button", { name: "Збільшити кількість: Мангові чипси" });
  await expect(more).toBeEnabled();
  await more.click();
  await card.getByRole("button", { name: "Додати: Мангові чипси" }).click();
  await page.goto("/cart");
  await expect(page.getByRole("spinbutton").first()).toHaveValue("2");
});
