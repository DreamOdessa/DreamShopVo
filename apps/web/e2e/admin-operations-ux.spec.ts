import { expect, test } from "@playwright/test";
import { authenticateAsFixtureAdmin } from "./authenticated-fixture";

test("mobile admin order filters stay selected when opening and returning from an order", async ({ context, page }) => {
  await authenticateAsFixtureAdmin(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin/orders?period=all&status=processing");
  const orderList = page.getByRole("region", { name: "Список замовлень" });
  await expect(orderList.getByText("В обробці", { exact: true })).toBeVisible();
  await expect(orderList.getByText(/Нова пошта · Одеса/)).toBeVisible();
  await page.getByRole("region", { name: "Пошук і параметри" }).getByText("Дії", { exact: true }).click();
  const exportLink = page.getByRole("link", { name: "Експорт CSV" });
  await expect(exportLink).toHaveAttribute("href", /\/admin\/orders\/export\?period=all&status=processing|\/admin\/orders\/export\?status=processing&period=all/);
  const csv = await context.request.get("/admin/orders/export?period=all&status=processing");
  expect(await csv.text()).toMatch(/1042/);
  expect(await csv.text()).not.toMatch(/1043/);
  const recentCsv = await context.request.get("/admin/orders/export?period=7d&status=processing");
  expect(await recentCsv.text()).not.toMatch(/1042/);
  const downloadPromise = page.waitForEvent("download");
  await exportLink.click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.csv$/);
  await orderList.getByRole("link", { name: "Відкрити замовлення №1042" }).click();
  await expect(page.getByRole("heading", { name: "Замовлення №1042", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Копіювати телефон" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Копіювати адресу доставки" })).toBeVisible();
  await expect(page.getByText("Для відправлення Новою поштою потрібна ТТН із 14 цифр.")).toBeVisible();
  await page.getByRole("combobox", { name: "Новий статус" }).selectOption("cancelled");
  const update = page.getByRole("button", { name: "Оновити статус" });
  await expect(update).toBeDisabled();
  await page.getByRole("checkbox", { name: "Підтверджую скасування замовлення" }).check();
  await expect(update).toBeEnabled();
  await page.getByRole("link", { name: "До замовлень" }).click();
  await expect(page).toHaveURL(/\/admin\/orders\?period=all&status=processing|\/admin\/orders\?status=processing&period=all/);
});

test("mobile customer discount shows the saved percent and enables editing only after a change", async ({ context, page }) => {
  await authenticateAsFixtureAdmin(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin/customers/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
  const discount = page.getByRole("complementary");
  const input = discount.getByRole("spinbutton", { name: "Персональна знижка у відсотках" });
  const save = discount.getByRole("button", { name: "Зберегти знижку" });
  await expect(save).toBeDisabled();
  await expect(discount.getByText(/Збережено: .*%/)).toBeVisible();
  expect((await save.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await input.fill("17.5");
  await expect(save).toBeEnabled();
  await save.click();
  await expect(discount.getByText("Знижку збережено.", { exact: true })).toBeVisible();
  await expect(discount.getByText("Збережено: 17,5%", { exact: true })).toBeVisible();
  await expect(save).toBeDisabled();
});

test("operational pages fit the supported widths and expose dashboard service states", async ({ context, page }) => {
  await authenticateAsFixtureAdmin(context);
  for (const [width, height] of [[320, 700], [390, 844], [768, 1024], [1440, 900], [844, 390]]) {
    await page.setViewportSize({ width, height });
    for (const [path, heading] of [
      ["/admin/dashboard", "Огляд роботи"],
      ["/admin/orders", "Замовлення"],
      ["/admin/orders/66666666-6666-4666-8666-666666666666", "Замовлення №1042"],
      ["/admin/customers", "Клієнти"],
      ["/admin/customers/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "Марія Клієнт"],
    ]) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${path} at ${width}`).toBe(width);
    }
  }
  await page.goto("/admin/dashboard");
  await expect(page.getByText("Налаштовано", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Вимкнено", { exact: true }).filter({ visible: true })).toBeVisible();
});
