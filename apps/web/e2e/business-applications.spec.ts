import { expect, test, type Page } from "@playwright/test";
import { authenticateAsFixtureAdmin, authenticateAsFixtureBuyer } from "./authenticated-fixture";

test("buyer submits to admin, sees rejection, reapplies and receives a permanent discount", async ({ browser }) => {
  const [buyer, administrator] = await Promise.all([
    browser.newContext({ viewport: { width: 390, height: 844 } }),
    browser.newContext(),
  ]);
  await Promise.all([authenticateAsFixtureBuyer(buyer), authenticateAsFixtureAdmin(administrator)]);
  const [buyerPage, adminPage] = await Promise.all([buyer.newPage(), administrator.newPage()]);

  const submit = async (page: Page, name: string) => {
    const entry = page.getByRole("region", { name: "Заявка для бізнесу" });
    await entry.getByRole("textbox", { name: "Назва закладу" }).fill(name);
    await entry.getByLabel("Тип закладу").fill("Кав’ярня");
    await entry.getByLabel("Місто", { exact: true }).fill("Одеса");
    await entry.getByLabel("Адреса закладу").fill("вулиця Тестова, 21");
    await entry.getByLabel("Контактна особа").fill("Олена Тестова");
    await entry.getByLabel("Телефон").fill("+380001234567");
    await entry.getByLabel("Що ви продаєте і хто ваші клієнти").fill("Відвідувачі кав’ярні");
    await entry.getByLabel("Потрібні товари, обсяги та інші деталі").fill("Щомісяця 10 пачок");
    await entry.getByRole("checkbox").check();
    await entry.getByRole("button", { name: "Надіслати заявку" }).click();
    await expect(entry.getByText("На розгляді", { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  };

  try {
    await buyerPage.goto("/admin/business-applications");
    await expect(buyerPage).toHaveURL(/\/account$/);
    await buyerPage.goto("/wholesale");
    await submit(buyerPage, "Кав’ярня для тесту");
    await adminPage.goto("/admin/business-applications?application=b2000000-0000-4000-8000-000000000001");
    await expect(adminPage.getByRole("heading", { name: "Кав’ярня для тесту" })).toBeVisible();
    const application = adminPage.getByRole("listitem").filter({
      has: adminPage.getByRole("heading", { name: "Кав’ярня для тесту", exact: true }),
    });
    await expect(application.getByText("вулиця Тестова, 21", { exact: true })).toBeVisible();
    await adminPage.getByRole("textbox", { name: "Коментар для закладу" }).fill("Уточніть контактні дані");
    await adminPage.getByRole("button", { name: "Відхилити заявку" }).click();
    await expect(adminPage.getByText(/ · Відхилено$/)).toBeVisible();
    await buyerPage.reload();
    await expect(buyerPage.getByText("Уточніть контактні дані")).toBeVisible();

    await submit(buyerPage, "Оновлена кав’ярня");
    await adminPage.goto("/admin/business-applications");
    await expect(adminPage.getByRole("heading", { name: "Оновлена кав’ярня" })).toBeVisible();
    await adminPage.getByRole("spinbutton", { name: "Постійна знижка, %" }).fill("15");
    await adminPage.getByRole("button", { name: "Схвалити і встановити знижку" }).click();
    await expect(adminPage.getByText("Заявок із цим статусом немає.")).toBeVisible();
    await buyerPage.reload();
    await expect(buyerPage.getByText("Схвалено", { exact: true })).toBeVisible();
    await expect(buyerPage.getByText("15%", { exact: true })).toBeVisible();
    await expect(buyerPage.getByRole("button", { name: "Надіслати заявку" })).toHaveCount(0);
  } finally {
    await Promise.all([buyer.close(), administrator.close()]);
  }
});
