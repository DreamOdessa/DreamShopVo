import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { authenticateAsFixtureAdmin, authenticateAsNewBusinessFixtureBuyer } from "./authenticated-fixture";

test("buyer submits to admin, sees rejection, reapplies and receives a permanent discount", async ({ browser }) => {
  const [buyer, administrator] = await Promise.all([
    browser.newContext({ viewport: { width: 390, height: 844 } }),
    browser.newContext(),
  ]);
  await Promise.all([authenticateAsNewBusinessFixtureBuyer(buyer), authenticateAsFixtureAdmin(administrator)]);
  const [buyerPage, adminPage] = await Promise.all([buyer.newPage(), administrator.newPage()]);

  const suffix = randomUUID().slice(-8);
  const initialName = `Кав’ярня для тесту ${suffix}`;
  const revisedName = `Оновлена кав’ярня ${suffix}`;
  const applicationEntry = (page: Page) => page.getByRole("region", { name: "Заявка для бізнесу" });
  const applicationStatus = (page: Page, name: string) =>
    applicationEntry(page).getByRole("status").filter({ has: page.getByRole("heading", { name, exact: true }) });
  const adminApplication = (name: string) => adminPage.getByRole("listitem").filter({
    has: adminPage.getByRole("heading", { name, exact: true }),
  });

  const submit = async (page: Page, name: string) => {
    const entry = applicationEntry(page);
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
    await expect(applicationStatus(page, name).getByText("На розгляді", { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  };

  try {
    await buyerPage.goto("/admin/business-applications");
    await expect(buyerPage).toHaveURL(/\/account$/);
    await buyerPage.goto("/wholesale");
    await submit(buyerPage, initialName);
    await adminPage.goto("/admin/business-applications");
    const initialApplication = adminApplication(initialName);
    await expect(initialApplication.getByText("вулиця Тестова, 21", { exact: true })).toBeVisible();
    await initialApplication.getByRole("textbox", { name: "Коментар для закладу" }).fill("Уточніть контактні дані");
    await initialApplication.getByRole("button", { name: "Відхилити заявку" }).click();
    await expect(initialApplication).toHaveCount(0);
    await adminPage.getByRole("link", { name: "Відхилено", exact: true }).click();
    await expect(initialApplication.getByText(/ · Відхилено$/)).toBeVisible();
    await buyerPage.reload();
    await expect(applicationStatus(buyerPage, initialName).getByText("Уточніть контактні дані")).toBeVisible();

    await submit(buyerPage, revisedName);
    await adminPage.goto("/admin/business-applications");
    const revisedApplication = adminApplication(revisedName);
    await revisedApplication.getByRole("spinbutton", { name: "Постійна знижка, %" }).fill("15");
    await revisedApplication.getByRole("button", { name: "Схвалити і встановити знижку" }).click();
    await expect(revisedApplication).toHaveCount(0);
    await buyerPage.reload();
    const approved = applicationStatus(buyerPage, revisedName);
    await expect(approved.getByText("Схвалено", { exact: true })).toBeVisible();
    await expect(approved.getByText("15%", { exact: true })).toBeVisible();
    await expect(applicationEntry(buyerPage).getByRole("button", { name: "Надіслати заявку" })).toHaveCount(0);
  } finally {
    await Promise.all([buyer.close(), administrator.close()]);
  }
});
