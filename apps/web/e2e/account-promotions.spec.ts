import { expect, test } from "@playwright/test";
import { authenticateAsFixtureAdmin } from "./authenticated-fixture";

test.skip(process.env.DREAMSHOP_PROMOTIONS_ENABLED !== "true" || process.env.DREAMSHOP_BUNDLES_ENABLED === "true", "Requires only the account promo feature");

test("activate a coupon in the account and automatically use it in checkout", async ({ context, page }) => {
  await page.goto("/offers");
  await expect(page.getByRole("heading", { name: "Разом дешевше" })).toHaveCount(0);
  await page.goto("/account");
  await expect(page).toHaveURL(/\/auth/);
  await authenticateAsFixtureAdmin(context);
  await page.goto("/account");
  const promo = page.getByRole("region", { name: "Промокоди", exact: true });
  await promo.getByRole("textbox", { name: "Промокод" }).fill("NO-SUCH-CODE");
  await promo.getByRole("button", { name: "Активувати промокод" }).click();
  await expect(promo.getByRole("alert")).toContainText("Промокод недійсний");
  await promo.getByRole("textbox", { name: "Промокод" }).fill("fixture25");
  await promo.getByRole("button", { name: "Активувати промокод" }).click();
  await expect(promo.getByRole("status")).toContainText("знижка 25%");
  await page.reload();
  await expect(promo).toContainText("Персональний промокод: −25%");
  await expect(promo).toContainText("без кінцевої дати");

  await page.goto("/catalog");
  const card = page.locator(".product-card").filter({ has: page.getByRole("heading", { name: "Мангові чипси", exact: true }) });
  await expect(card.locator(".product-card-price-row strong")).toContainText("135");
  await expect(card.locator("del")).toContainText("180");

  await page.addInitScript(() => {
    if (sessionStorage.getItem("account-promo-test-seeded")) return;
    localStorage.setItem("dreamshop_cart_v1", JSON.stringify([
      { id: "22222222-2222-4222-8222-222222222222", name: "Мангові чипси",
        slug: "mango-chips", price: 180, imageObjectKey: null,
        quantity: 1, inStock: true, stockQuantity: 9 },
    ]));
    sessionStorage.setItem("account-promo-test-seeded", "1");
  });
  await page.goto("/cart");
  await expect(page.getByText("Знижка за промокодом (25%)")).toBeVisible();
  await page.goto("/checkout");
  await expect(page.getByText("Персональний промокод", { exact: true })).toBeVisible();
  await expect(page.locator(".cart-summary-total")).toContainText("135");
  await expect(page.getByLabel("Промокод (необов’язково)")).toHaveCount(0);
  const submit = page.getByRole("button", { name: "Підтвердити замовлення" });
  if (!(await page.getByLabel("Прізвище").inputValue())) await page.getByLabel("Прізвище").fill("Тестова");
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page.getByRole("heading", { name: "Дякуємо, замовлення прийнято" })).toBeVisible();
  await expect(page.getByText(/135,00/).first()).toBeVisible();
});

test("admin selects a time limit or saves a permanent code without enabling bundles", async ({ context, page }) => {
  await authenticateAsFixtureAdmin(context);
  await page.goto("/admin/promotions");
  await expect(page.getByRole("heading", { name: "Промокоди", exact: true })).toBeVisible();
  const form = page.getByRole("region", { name: "Новий промокод" });
  await expect(form.getByText("Разом дешевше")).toHaveCount(0);
  await expect(form.getByLabel("Строк дії")).toHaveValue("temporary");
  const end = form.getByLabel("Останній день дії (UTC, включно)");
  await expect(end).toHaveAttribute("required", "");
  await form.getByLabel("Строк дії").selectOption("permanent");
  await expect(end).toHaveCount(0);
  await expect(form.getByText("Діє, доки адміністратор не вимкне код.")).toBeVisible();
  await form.getByLabel("Назва або опис знижки").fill("Постійна знижка");
  await form.getByLabel("Знижка, %").fill("12");
  await form.getByRole("textbox", { name: "Промокод", exact: true }).fill("FIXTURE12");
  await form.getByRole("button", { name: "Зберегти чернетку" }).click();
  await expect(form.getByRole("status")).toContainText("Чернетку створено");
  const list = page.getByRole("region", { name: "Останні промокоди" });
  await expect(list).toContainText("Постійна знижка · 12%");
  await expect(list).toContainText("Без кінцевої дати");
  await list.getByRole("button", { name: "Увімкнути" }).click();
  await expect(list.getByRole("button", { name: "Вимкнути" })).toBeVisible();
});
