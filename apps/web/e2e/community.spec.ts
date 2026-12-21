import { expect, test } from "@playwright/test";

import { authenticateAsFixtureAdmin, authenticateAsFixtureBuyer } from "./authenticated-fixture";

test.skip(process.env.DREAMSHOP_COMMUNITY_ENABLED !== "1" || Boolean(process.env.PLAYWRIGHT_BASE_URL), "Requires the text community fixture");

test("a buyer's text review is private until moderated, and can still be withdrawn if purchase history fails", async ({ baseURL, browser, page }) => {
  const buyer = await browser.newContext({ baseURL });
  const admin = await browser.newContext({ baseURL });
  try {
    const product = "/product/mango-chips";
    const reviewText = "Дуже хрумкі мангові чипси для десерту.";
    const buyerPage = await buyer.newPage();
    const adminPage = await admin.newPage();
    await authenticateAsFixtureBuyer(buyer);
    await authenticateAsFixtureAdmin(admin);
    await buyerPage.goto(product);
    const form = buyerPage.getByRole("form", { name: "Написати відгук" });
    await form.getByLabel("Оцінка").selectOption("5");
    await form.getByRole("textbox", { name: "Відгук", exact: true }).fill(reviewText);
    await form.getByRole("checkbox", { name: /Погоджуюся/ }).check();
    await form.getByRole("button", { name: "Надіслати на модерацію" }).click();
    await expect(buyerPage.getByText("Ваш відгук: На модерації.")).toBeVisible({ timeout: 15000 });
    await expect(buyerPage.getByRole("button", { name: "Видалити відгук" })).toBeVisible();
    await page.goto(product);
    await expect(page.getByRole("region", { name: "Відгуки покупців" })).not.toContainText(reviewText);
    await buyerPage.goto("/admin/reviews");
    await expect(buyerPage).toHaveURL(/\/account/);

    await adminPage.goto("/admin/reviews");
    const row = adminPage.getByRole("listitem").filter({ hasText: reviewText });
    await row.getByRole("button", { name: "Опублікувати" }).click();
    await expect(row).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("region", { name: "Відгуки покупців" })).toContainText(reviewText);

    await buyerPage.goto(product);
    await buyerPage.getByRole("checkbox", { name: /Підтверджую видалення/ }).check();
    await buyerPage.getByRole("button", { name: "Видалити відгук" }).click();
    await expect(buyerPage.getByRole("form", { name: "Написати відгук" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("region", { name: "Відгуки покупців" })).not.toContainText(reviewText);
  } finally {
    await buyer.close();
    await admin.close();
  }
});

test("the buyer can subscribe, cancel, and use the account notification to open the product", async ({ baseURL, browser, context, page }) => {
  await page.goto("/product/strawberry-chips");
  const region = page.getByRole("region", { name: "Товар закінчився?" });
  await expect(region.getByRole("link", { name: "Увійти для нагадування" })).toHaveAttribute("href", /\/auth\?next=/);
  await authenticateAsFixtureBuyer(context);
  await page.reload();
  await region.getByRole("button", { name: "Сповістити про наявність" }).click();
  await expect(region.getByRole("button", { name: "Скасувати нагадування" })).toBeVisible();
  await page.reload();
  await region.getByRole("button", { name: "Скасувати нагадування" }).click();
  await expect(region.getByRole("button", { name: "Сповістити про наявність" })).toBeVisible();
  await region.getByRole("button", { name: "Сповістити про наявність" }).click();
  await expect(region.getByRole("button", { name: "Скасувати нагадування" })).toBeVisible();
  const admin = await browser.newContext({ baseURL });
  try {
    await authenticateAsFixtureAdmin(admin);
    const adminPage = await admin.newPage();
    await adminPage.goto("/admin");
    await adminPage.getByRole("spinbutton", { name: "Залишок товару Полуничні чипси" }).fill("3");
    await adminPage.getByRole("button", { name: "Зберегти залишок товару Полуничні чипси" }).click();
    await expect(adminPage.getByText("Збережено: 3 шт.")).toBeVisible();
  } finally {
    await admin.close();
  }
  await page.goto("/account#notifications");
  const productLink = page.getByRole("link", { name: "Переглянути товар", exact: true });
  await expect(productLink).toHaveAttribute("href", "/product/strawberry-chips");
  await productLink.click();
  await expect(page.getByRole("heading", { name: "Полуничні чипси", exact: true })).toBeVisible();
  await expect(region).toHaveCount(0);
});
