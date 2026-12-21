import { expect, test } from "@playwright/test";
import { authenticateAsFixtureAdmin } from "./authenticated-fixture";

const mango = "22222222-2222-4222-8222-222222222222";
const fruit = "11111111-1111-4111-8111-111111111111";

test("mobile admin opens product creation on demand and returns to the filtered row", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await authenticateAsFixtureAdmin(context);
  const filteredHref = `/admin?${new URLSearchParams({ q: "Манго", sort: "price_low", stock: "active" })}`;
  await page.goto(filteredHref, { waitUntil: "domcontentloaded" }).catch(async (error: unknown) => {
    if (!(error instanceof Error) || !error.message.includes("net::ERR_ABORTED")) throw error;
    await page.goto(filteredHref, { waitUntil: "domcontentloaded" });
  });

  const creation = page.locator("summary:visible").filter({ hasText: "Додати товар" });
  const details = page.locator("details:visible").filter({ has: creation });
  await expect(details).not.toHaveAttribute("open", "");
  await creation.click();
  await expect(details).toHaveAttribute("open", "");
  await creation.click();

  const edit = page.getByRole("link", { name: "Редагувати Мангові чипси", exact: true });
  await expect(edit).toBeVisible();
  await edit.click();
  await expect(page).toHaveURL(new RegExp(`/admin/products/${mango}\\?`));
  const fields = page.getByRole("region", { name: "Дані товару" });
  const media = page.getByRole("region", { name: "Фотографії товару" });
  expect((await fields.boundingBox())!.y).toBeLessThan((await media.boundingBox())!.y);
  await expect(fields.getByText("Посилання: /product/mango-chips")).toBeVisible();
  await expect(fields.getByRole("button", { name: "Зберегти", exact: true })).toBeVisible();

  const heights = await page.locator(".admin-media-preview").evaluateAll(
    (nodes) => nodes.map((node) => {
      const { left, top, height } = node.getBoundingClientRect();
      return { left, top, height };
    }),
  );
  expect(heights[0].height).toBeLessThanOrEqual(240);
  expect(heights[1].left).toBeLessThan(heights[2].left);
  const currentPrice = fields.getByRole("spinbutton", { name: "Ціна, ₴", exact: true });
  const originalPrice = fields.getByRole("spinbutton", { name: "Стара ціна, ₴", exact: true });
  await currentPrice.fill("171");
  await originalPrice.fill("100");
  await expect(fields.getByText("Стара ціна не може бути меншою за поточну.")).toBeVisible();
  await originalPrice.fill("200");
  await expect(fields.getByText("Стара ціна не може бути меншою за поточну.")).toHaveCount(0);

  if (process.env.DREAMSHOP_ADMIN_AUDIT_CAPTURE) {
    await page.locator("#product-edit").scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${process.env.DREAMSHOP_ADMIN_AUDIT_CAPTURE}/admin-product-390.png`, animations: "disabled" });
  }

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("link", { name: "До каталогу", exact: true }).click();
  await expect(edit).toBeInViewport();
  const url = new URL(page.url());
  expect(url.searchParams.get("q")).toBe("Манго");
  expect(url.searchParams.get("sort")).toBe("price_low");
  expect(url.searchParams.get("stock")).toBe("active");
  expect(url.hash).toBe(`#product-${mango}`);
});

test("mobile category editor previews the unpublished category and its link", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await authenticateAsFixtureAdmin(context);
  await page.goto(`/admin/categories/${fruit}`);
  const fields = page.getByRole("region", { name: "Налаштування категорії" });
  await fields.getByRole("textbox", { name: "Slug", exact: true }).fill("fruit-new");
  await expect(fields.getByText("Посилання: /catalog/fruit-new")).toBeVisible();
  await fields.getByRole("button", { name: "Попередній перегляд вітрини" }).click();
  const preview = fields.getByRole("region", { name: "Попередній перегляд вітрини" });
  await expect(preview.getByRole("heading", { name: "Фруктові чипси" })).toBeVisible();
  await fields.getByRole("checkbox", { name: "Активна", exact: true }).uncheck();
  await expect(preview.getByText("Приховано в магазині")).toBeVisible();
  await expect(fields.getByText("Анімована вітрина не публікує приховану категорію.", { exact: false })).toBeVisible();
});

test("mobile product media reserves its preview while showing upload progress", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await authenticateAsFixtureAdmin(context);
  let releaseUpload!: () => void;
  const pause = new Promise<void>((resolve) => { releaseUpload = resolve; });
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Media-Scope",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  await page.route("**/admin/media", async (route) => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers });
    } else {
      await pause;
      await route.fulfill({ status: 400, headers, json: { message: "Тестове завантаження відхилено." } });
    }
  });
  await page.goto(`/admin/products/${mango}`);
  const slot = page.getByRole("region", { name: "Головне фото", exact: true });
  const summary = slot.locator("summary");
  await summary.click();
  const before = (await slot.locator(".admin-media-preview").boundingBox())!.height;
  await slot.locator('input[type="file"]').setInputFiles({
    name: "image.png",
    mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2S8AAAAASUVORK5CYII=", "base64"),
  });
  try {
    await slot.getByRole("button", { name: /Завантажити|Замінити/ }).first().click();
    await expect(slot.getByRole("progressbar")).toBeVisible();
    expect((await slot.locator(".admin-media-preview").boundingBox())!.height).toBe(before);
  } finally {
    releaseUpload();
  }
  await expect(slot.getByRole("alert")).toContainText("Тестове завантаження відхилено.");
  await expect(slot.getByRole("progressbar")).toHaveCount(0);
});
