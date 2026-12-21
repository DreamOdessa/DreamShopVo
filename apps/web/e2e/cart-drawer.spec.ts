import { expect, test } from "@playwright/test";

import { authenticateAsFixtureBuyer } from "./authenticated-fixture";

const mango = {
  id: "22222222-2222-4222-8222-222222222222",
  imageObjectKey: null,
  inStock: true,
  name: "Мангові чипси",
  price: 180,
  quantity: 1,
  slug: "mango-chips",
  stockQuantity: 9,
};

test("the header opens a sidebar without leaving the page and restores keyboard focus", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/catalog");
  const headerCart = page.getByRole("banner").getByRole("link", { name: /^Кошик/ });
  await headerCart.focus();
  await page.keyboard.press("Enter");
  const cart = page.getByRole("dialog", { name: "Кошик", exact: true });
  const close = cart.getByRole("button", { name: "Закрити кошик" });
  const full = cart.getByRole("link", { name: "Відкрити повний кошик" });
  await expect(page).toHaveURL(/\/catalog$/);
  await expect(cart.getByText("Кошик порожній")).toBeVisible();
  await expect(close).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(full).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(cart).not.toBeVisible();
  await expect(headerCart).toBeFocused();
  await headerCart.click();
  await expect(cart).toBeVisible();
  await page.mouse.click(50, 120);
  await expect(cart).not.toBeVisible();
  await expect(headerCart).toBeFocused();
  await headerCart.click();
  await full.click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByRole("heading", { name: "Кошик порожній" })).toBeVisible();
});

test("mobile cart drawer edits shared quantities, supports undo and advances to checkout", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await authenticateAsFixtureBuyer(context);
  await page.addInitScript((item) => {
    if (!sessionStorage.getItem("drawer-cart-seeded")) {
      localStorage.setItem("dreamshop_cart_v1", JSON.stringify([item]));
      sessionStorage.setItem("drawer-cart-seeded", "yes");
    }
  }, mango);
  await page.goto("/catalog");
  const headerCart = page.getByRole("banner").getByRole("link", { name: /^Кошик/ });
  await headerCart.click();
  const cart = page.getByRole("dialog", { name: "Кошик", exact: true });
  const checkout = cart.getByRole("link", { name: "До оформлення" });
  await expect(checkout).toBeVisible();
  await cart.getByRole("button", { name: /^Збільшити кількість/ }).click();
  await expect(cart.locator("output")).toHaveText("2");
  await cart.getByRole("button", { name: "Видалити Мангові чипси" }).click();
  await expect(cart.getByText("Кошик порожній")).toBeVisible();
  await cart.getByRole("button", { name: "Повернути до кошика" }).click();
  await expect(cart.locator("output")).toHaveText("2");
  await checkout.click();
  await expect(page).toHaveURL(/\/checkout(?:\?|$)/);
  await expect(page.getByRole("heading", { level: 1, name: "Оформлення замовлення" })).toBeVisible();
});

test("drawer returns smoothly and restores focus only after it closes", async ({ page }) => {
  await page.goto("/catalog");
  const trigger = page.getByRole("banner").getByRole("link", { name: /^Кошик/ });
  await trigger.click();
  const drawer = page.getByRole("dialog", { name: "Кошик", exact: true });
  await expect(drawer).toHaveAttribute("data-phase", "open");
  const endX = await drawer.evaluate((el) => {
    const stop = () => el.getBoundingClientRect().left;
    return Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {}))).then(stop);
  });
  const slide = await drawer.evaluate((el) => {
    el.querySelector<HTMLButtonElement>('button[aria-label="Закрити кошик"]')!.click();
    return new Promise<{ phase?: string; open: boolean; x: number }>((done) => {
      window.setTimeout(() => done({
        phase: el.dataset.phase,
        open: (el as HTMLDialogElement).open,
        x: el.getBoundingClientRect().left,
      }), 140);
    });
  });
  expect(slide).toMatchObject({phase:"closing",open:true});
  expect(slide.x).toBeGreaterThan(endX + 15);
  await expect(drawer).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("reduced motion closes the drawer immediately", async ({ page }) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/catalog");
  const trigger = page.getByRole("banner").getByRole("link", { name: /^Кошик/ });
  await trigger.click();
  const drawer = page.getByRole("dialog", { name: "Кошик", exact: true });
  await expect(drawer).toBeVisible();
  expect(await drawer.evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration))).toBeLessThan(.005);
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("glass blur is confined to the drawer instead of the storefront", async ({ page }) => {
  await page.goto("/catalog");
  await page.getByRole("banner").getByRole("link", {name:/^Кошик/}).click();
  const drawer = page.getByRole("dialog", {name:"Кошик",exact:true});
  await expect(drawer).toBeVisible();
  const blur = await drawer.evaluate((el) => ({
    supported: CSS.supports("backdrop-filter","blur(1px)"),
    panel: getComputedStyle(el).backdropFilter,
    outside: getComputedStyle(el,"::backdrop").backdropFilter,
  }));
  expect(blur.outside).toBe("none");
  if (blur.supported) expect(blur.panel).toContain("blur(");
});

test("cart item photo and removal control sit inside the card on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.addInitScript((item) => {
    localStorage.setItem("dreamshop_cart_v1", JSON.stringify([item]));
  }, mango);
  await page.goto("/catalog");
  await page.getByRole("banner").getByRole("link", { name: /^Кошик/ }).click();
  const drawer = page.getByRole("dialog", { name: "Кошик", exact: true });
  const remove = drawer.getByRole("button", { name: "Видалити Мангові чипси" });
  await expect(remove).toBeVisible();
  const insets = await remove.evaluate((button) => {
    const row = button.closest("li")!;
    const bounds = row.getBoundingClientRect();
    return {
      photo: row.firstElementChild!.getBoundingClientRect().left - bounds.left,
      remove: bounds.right - button.getBoundingClientRect().right,
      fits: row.scrollWidth <= row.clientWidth,
    };
  });
  expect(insets.photo).toBeGreaterThanOrEqual(10);
  expect(insets.remove).toBeGreaterThanOrEqual(10);
  expect(insets.fits).toBe(true);
});
