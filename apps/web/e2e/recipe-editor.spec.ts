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
    await page.getByLabel("Тип матеріалу").filter({ visible: true }).selectOption("serving");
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
    const title = "Подача з лимоном і льодом";
    await expect(reader.getByRole("heading", { name: title })).toBeVisible();
    await reader.getByRole("link", { name: new RegExp(title) }).click();
    await expect(reader.getByRole("heading", { name: title })).toBeVisible();
    await expect(reader.getByRole("heading", { name: "Інгредієнти" })).toHaveCount(0);
    await expect(reader.locator('main a[href="/catalog/fruit-chips?available=1"]')).toBeVisible();

    await page.getByLabel("Видимість").selectOption("no");
    await page.getByRole("button", { name: "Зберегти чернетку" }).click();
    await expect(page.getByText("Чернетку збережено.", { exact: true })).toBeVisible();
    await reader.goto("/recipes");
    await expect(reader.getByRole("heading", { name: title })).toHaveCount(0);

    await page.getByText("Видалити матеріал", { exact: true }).click();
    await page.getByRole("checkbox", { name: "Підтверджую остаточне видалення" }).check();
    await page.getByRole("button", { name: "Видалити остаточно" }).click();
    await expect(page.getByText("Матеріал видалено.", { exact: true })).toBeVisible();
  } finally {
    await guest.close();
  }
});

test("recipe editor attaches a catalog product and uses the authenticated cover uploader", async ({ page, context }) => {
  await authenticateAsFixtureAdmin(context);
  const imageKey = "categories/2026/12/12345678-1234-4234-8234-123456789abc.png";
  let uploadCount = 0;
  await page.route((url) => url.pathname === "/admin/media", async (route) => {
    const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, x-media-scope", "Access-Control-Allow-Methods": "POST, OPTIONS" };
    if (route.request().method() === "OPTIONS") { await route.fulfill({ status: 204, headers }); return; }
    if (route.request().method() !== "POST") { await route.continue(); return; }
    expect(route.request().headers()["x-media-scope"]).toBe("categories");
    expect(route.request().headers().authorization).toMatch(/^Bearer /);
    uploadCount += 1;
    await route.fulfill({ status: 201, headers, json: { key: imageKey } });
  });
  await page.goto("/admin/recipes");
  const editing = page.getByRole("region", { name: "Новий матеріал" }).filter({ visible: true });
  await editing.getByLabel("Назва", { exact: true }).fill("Чай із манго");
  await editing.getByLabel("Короткий опис").fill("Подавайте зі свіжим льодом.");
  await editing.getByLabel("Кроки приготування (по одному на рядок)").fill("Заваріть чай і додайте манго.");
  await editing.getByText("Знайти й додати товар", { exact: true }).click();
  await editing.getByRole("searchbox", { name: "Пошук товару" }).fill("Манго");
  await editing.getByRole("button", { name: /^Додати: Мангові чипси$/ }).click();
  await editing.getByLabel("Кількість упаковок (Мангові чипси)").fill("2");
  await editing.getByLabel("Як назвати в рецепті (Мангові чипси, за бажанням)").fill("2 скибочки манго");
  await editing.getByLabel("Завантажити фото").setInputFiles({ name: "mango.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8FcAAAAASUVORK5CYII=", "base64") });
  await expect(editing.getByRole("status").filter({ hasText: "Фото завантажено" })).toBeVisible();
  expect(uploadCount).toBe(1);
  await editing.getByRole("button", { name: "Зберегти чернетку" }).click();
  const saved = page.getByRole("region", { name: "Редагувати матеріал" }).filter({ visible: true });
  await expect(saved.getByLabel("Кількість упаковок (Мангові чипси)")).toHaveValue("2");
  await expect(saved.getByLabel("Як назвати в рецепті (Мангові чипси, за бажанням)")).toHaveValue("2 скибочки манго");
  await expect(saved.getByRole("img", { name: "Фото: Чай із манго" })).toHaveAttribute("src", new RegExp(imageKey + "$"));
});
