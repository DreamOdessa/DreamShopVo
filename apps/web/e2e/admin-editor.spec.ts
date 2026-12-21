import { expect, test } from "@playwright/test";

import { authenticateAsFixtureAdmin } from "./authenticated-fixture";

const productId = "22222222-2222-4222-8222-222222222222";

test("admin catalog exposes quick edits and bounded bulk choices", async ({ page, context }) => {
  await authenticateAsFixtureAdmin(context);
  await page.goto("/admin");
  const list = page.getByRole("region", { name: "Товари" });
  const creation = page.locator("details:visible").filter({ has: page.locator("summary").filter({ hasText: "Додати товар" }) });
  await creation.locator("summary").click();
  await expect(creation.getByRole("checkbox", { name: "Не застосовувати знижки" })).not.toBeChecked();
  await creation.locator("summary").click();
  await expect(list.getByRole("spinbutton", { name: "Ціна товару Мангові чипси" })).toHaveValue("180");
  await expect(list.getByRole("spinbutton", { name: "Залишок товару Мангові чипси" })).toHaveValue("9");
  await list.getByRole("checkbox", { name: "Вибрати Мангові чипси" }).check();
  await list.getByLabel("Групова дія").selectOption("hide");
  await expect(list.getByLabel("Групова дія")).toHaveValue("hide");
  await expect(list.getByRole("option", { name: /видалити/i })).toHaveCount(0);
});

test("admin editor previews unsaved text and guards leaving without saving", async ({ page, context }) => {
  await authenticateAsFixtureAdmin(context);
  await page.goto(`/admin/products/${productId}`);
  const editor = page.getByRole("region", { name: "Дані товару" });
  await expect(page.getByRole("button", { name: "Створити копію-чернетку" })).toBeVisible();
  await expect(editor.getByRole("checkbox", { name: "Не застосовувати знижки" })).not.toBeChecked();
  await editor.getByRole("checkbox", { name: "Не застосовувати знижки" }).check();
  await expect(editor.getByText("Є незбережені зміни.")).toBeVisible();
  await editor.getByRole("textbox", { name: "Назва" }).fill("Перевірка чернетки");
  await expect(editor.getByText("Є незбережені зміни.")).toBeVisible();
  await editor.getByRole("button", { name: "Попередній перегляд картки" }).click();
  await expect(editor.getByRole("region", { name: "Попередній перегляд картки" })).toContainText("Перевірка чернетки");
  const dialogPromise = page.waitForEvent("dialog");
  const attempt = page.getByRole("link", { name: "До каталогу", exact: true }).click();
  const dialog = await dialogPromise;
  expect(dialog.message()).toContain("незбережені зміни");
  await dialog.dismiss();
  await attempt;
  await expect(page).toHaveURL(new RegExp(`/admin/products/${productId}`));
});

test("admin editor reflects the saved discount exclusion", async ({ page, context }) => {
  await authenticateAsFixtureAdmin(context);
  await page.goto("/admin/products/77777777-7777-4777-8777-777777777777");
  const editor = page.getByRole("region", { name: "Дані товару" });
  await expect(editor.getByRole("checkbox", { name: "Не застосовувати знижки" }))
    .toBeChecked({ checked: process.env.DREAMSHOP_BUNDLES_ENABLED !== "true" });
});

test("admin dashboard shows waiting Telegram messages without reporting an empty queue", async ({ page, context }) => {
  await authenticateAsFixtureAdmin(context);
  await page.goto("/admin/dashboard");
  const monitor = page.getByRole("region", { name: "Інтеграції та Telegram" });

  await expect(monitor.getByText("Є повідомлення, які ще очікують надсилання.")).toBeVisible();
  await expect(monitor.getByText("Невідправлених повідомлень немає")).toHaveCount(0);
});
