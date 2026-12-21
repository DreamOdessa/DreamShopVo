import { expect, test } from "@playwright/test";
import { authenticateAsFixtureAdmin } from "./authenticated-fixture";

test("editorial drafts stay private and a serving idea can be published, edited and withdrawn", async ({ browser, page, context, baseURL }) => {
  const guest = await browser.newContext({ baseURL });
  try {
    const reader = await guest.newPage();
    await reader.goto("/admin/recipes");
    await expect(reader).toHaveURL(/\/auth/);

    await authenticateAsFixtureAdmin(context);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/admin/recipes");
    await page.getByLabel("Тип матеріалу").selectOption("serving");
    await page.getByLabel("Назва", { exact: true }).fill("Подача з лимоном");
    await page.getByLabel("Короткий опис").fill("Свіжий цитрус до високої склянки.");
    await page.getByLabel("Ідея подачі", { exact: true }).fill("Закріпіть скибочку лимона на краю склянки.");
    await page.getByLabel("Категорія товарів").selectOption("11111111-1111-4111-8111-111111111111");
    await page.getByRole("button", { name: "Зберегти чернетку" }).click();
    await expect(page.getByText("Чернетку збережено.", { exact: true })).toBeVisible();

    await reader.goto("/recipes");
    await expect(reader.getByRole("heading", { name: "Лимонний спритц" })).toBeVisible();
    await expect(reader.getByRole("heading", { name: "Подача з лимоном" })).toHaveCount(0);

    await page.getByLabel("Назва", { exact: true }).fill("Подача з лимоном і льодом");
    await page.getByLabel("Видимість").selectOption("yes");
    await page.getByRole("button", { name: "Зберегти й опублікувати" }).click();
    await expect(page.getByText("Матеріал опубліковано.", { exact: true })).toBeVisible();

    await reader.reload();
    const idea = reader.getByRole("article", { name: "Подача з лимоном і льодом" });
    await expect(idea).toBeVisible();
    await expect(idea.getByRole("heading", { name: "Інгредієнти" })).toHaveCount(0);
    await expect(idea.getByRole("link", { name: "Фруктові чипси" })).toHaveAttribute("href", "/catalog/fruit-chips?available=1");

    await page.getByLabel("Видимість").selectOption("no");
    await page.getByRole("button", { name: "Зберегти чернетку" }).click();
    await expect(page.getByText("Чернетку збережено.", { exact: true })).toBeVisible();
    await reader.reload();
    await expect(idea).toHaveCount(0);

    await page.getByText("Видалити матеріал", { exact: true }).click();
    await page.getByRole("checkbox", { name: "Підтверджую остаточне видалення" }).check();
    await page.getByRole("button", { name: "Видалити остаточно" }).click();
    await expect(page.getByText("Матеріал видалено.", { exact: true })).toBeVisible();
  } finally {
    await guest.close();
  }
});
