import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { authenticateAsFixtureAdmin } from "./authenticated-fixture";

test.setTimeout(90_000);

const viewports = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "mobile", width: 390, height: 844 },
  { name: "narrow mobile", width: 320, height: 700 },
  { name: "landscape", width: 844, height: 390 },
];

async function openPublicPage(page: Page, path = "/") {
  const response = await page.goto(path, { waitUntil: "domcontentloaded" });

  expect(response?.ok(), `Expected ${path} to return a successful response`).toBe(true);
}

const fixtureCartItem = {
  id: "22222222-2222-4222-8222-222222222222",
  imageObjectKey: null,
  inStock: true,
  name: "Мангові чипси",
  price: 180,
  quantity: 2,
  slug: "mango-chips",
  stockQuantity: 9,
};

async function seedFixtureCart(page: Page) {
  await page.addInitScript((item) => {
    localStorage.setItem("dreamshop_cart_v1", JSON.stringify([item]));
  }, fixtureCartItem);
}

async function expectNoHorizontalOverflow(page: Page, path: string) {
  const overflow = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    offenders:
      document.documentElement.scrollWidth > window.innerWidth
        ? Array.from(document.querySelectorAll<HTMLElement>("body *"))
            .map((element) => {
              const rect = element.getBoundingClientRect();
              return {
                className:
                  typeof element.className === "string"
                    ? element.className
                    : element.getAttribute("class") ?? "",
                right: Math.round(rect.right),
                tag: element.tagName,
                width: Math.round(rect.width),
              };
            })
            .filter((element) => element.right > window.innerWidth + 1)
            .slice(0, 8)
        : [],
    viewportWidth: window.innerWidth,
  }));

  expect(overflow, `Horizontal overflow at ${path}`).toEqual({
    documentWidth: overflow.viewportWidth,
    offenders: [],
    viewportWidth: overflow.viewportWidth,
  });
}

for (const viewport of viewports) {
  test(`public storefront screens are usable at ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const screens = [
      { heading: "Фруктові чипси та прикраси для коктейлів", path: "/" },
      { heading: "Каталог", path: "/catalog" },
      { heading: "Фруктові чипси", path: "/catalog/fruit-chips" },
      { heading: "Мангові чипси", path: "/product/mango-chips" },
      { heading: "Полуничні чипси", path: "/product/strawberry-chips" },
      { heading: "Кошик порожній", path: "/cart" },
      { heading: "Раді бачити знову", path: "/auth" },
      { heading: "Відновлення пароля", path: "/auth/forgot-password" },
      { heading: "Вхід через Telegram", path: "/auth/telegram" },
    ];

    for (const screen of screens) {
      await openPublicPage(page, screen.path);
      await expect(
        page.getByRole("heading", { level: 1, name: screen.heading }),
      ).toBeVisible();
      if (screen.path === "/checkout") {
        const checkoutSummary = page.locator(".checkout-summary");

        await expect(
          page.getByRole("option", { name: "Переказ на рахунок" }),
        ).toHaveCount(0);
        await expect(
          checkoutSummary.getByText("Оплачується окремо перевізнику"),
        ).toBeVisible();
        await expect(
          checkoutSummary.getByText("Разом за товари"),
        ).toBeVisible();
      }
      await expectNoHorizontalOverflow(page, screen.path);
    }
  });

  test(`authenticated and admin screens are usable at ${viewport.name}`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize(viewport);
    await authenticateAsFixtureAdmin(context);
    await seedFixtureCart(page);
    await page.goto("/");

    const screens = [
      { heading: "Оформлення замовлення", path: "/checkout" },
      { heading: "Вітаємо, Олена", path: "/account" },
      { heading: "Обране", path: "/wishlist" },
      { heading: "Замовлення в обробці", path: "/orders/66666666-6666-4666-8666-666666666666" },
      { heading: "Огляд роботи", path: "/admin/dashboard" },
      { heading: "Каталог товарів", path: "/admin" },
      { heading: "Фруктові чипси", path: "/admin/categories/11111111-1111-4111-8111-111111111111" },
      {
        heading: "Мангові чипси",
        path: "/admin/products/22222222-2222-4222-8222-222222222222",
      },
      { heading: "Клієнти", path: "/admin/customers" },
      { heading: "Марія Клієнт", path: "/admin/customers/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" },
      { heading: "Замовлення", path: "/admin/orders" },
      { heading: "Замовлення №1042", path: "/admin/orders/66666666-6666-4666-8666-666666666666" },
    ];

    for (const screen of screens) {
      await openPublicPage(page, screen.path);
      await expect(
        page.getByRole("heading", { level: 1, name: screen.heading }),
      ).toBeVisible();
      await expectNoHorizontalOverflow(page, screen.path);
    }
  });
}

test("public storefront has no serious or critical axe violations", async ({ page }) => {
  const publicPaths = [
    "/",
    "/catalog",
    "/product/mango-chips",
    "/product/strawberry-chips",
    "/cart",
    "/delivery",
    "/auth",
  ];

  for (const path of publicPaths) {
    await openPublicPage(page, path);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    const blockingViolations = results.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    );

    expect(
      blockingViolations.map(({ id, nodes }) => ({
        id,
        nodes: nodes.map(({ failureSummary, target }) => ({ failureSummary, target })),
      })),
      `Accessibility violations at ${path}`,
    ).toEqual([]);
  }
});

test("authenticated and admin references have no serious or critical axe violations", async ({
  context,
  page,
}) => {
  await authenticateAsFixtureAdmin(context);
  await seedFixtureCart(page);
  await page.goto("/");

  const authenticatedPaths = [
    "/checkout",
    "/account",
    "/admin/dashboard",
    "/admin/products/22222222-2222-4222-8222-222222222222",
    "/admin/orders",
  ];

  for (const path of authenticatedPaths) {
    await openPublicPage(page, path);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    const blockingViolations = results.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    );

    expect(
      blockingViolations.map(({ id, nodes }) => ({
        id,
        nodes: nodes.map(({ failureSummary, target }) => ({ failureSummary, target })),
      })),
      `Accessibility violations at ${path}`,
    ).toEqual([]);
  }
});

test("the homepage keeps its full-screen emblem and disables motion on request", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openPublicPage(page);
  const mark = page.locator(".store-home-emblem");
  await expect(page.locator('link[rel="preload"][imagesrcset*="small-icon.png"]')).toHaveCount(0);
  await expect(page.locator('link[rel="preload"][imagesrcset*="logo.png"]')).toHaveCount(1);
  const jump = page.locator(".store-home-hero").getByRole("link", { name: "Популярні товари" });
  expect((await mark.boundingBox())?.width).toBeGreaterThan(300);
  expect((await jump.boundingBox())?.y).toBeLessThan(790);
  await expect(mark).toHaveCSS("animation-name", "none");
  await jump.click();
  await page.locator("#home-products").getByRole("link", { name: "Дивитися всі" }).click();
  await expect(page).toHaveURL(/\/catalog$/);
  await expect(page.locator(".store-route-enter")).toHaveCSS("animation-name", "none");
  await expect(page.getByRole("heading", { level: 1, name: "Каталог" })).toBeVisible();
});

test("Cyrillic product links survive direct loads and navigation", async ({ page }) => {
  const slug = "syrup-жасмин";
  await openPublicPage(page, "/catalog");
  await page.getByRole("link", { name: "Сироп Жасмин", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Сироп Жасмин", level: 1 })).toBeVisible();
  await openPublicPage(page, `/product/${encodeURIComponent(slug)}`);
  await expect(page.getByRole("heading", { name: "Сироп Жасмин", level: 1 })).toBeVisible();
});

test("catalog search, filters, and reset work together", async ({ page }) => {
  await openPublicPage(page, "/catalog");
  await page.getByRole("searchbox", { name: "Пошук товарів" }).fill("манго");
  await expect(page.getByRole("list", { name: "Підказки пошуку" })).toBeVisible();
  await page.locator(".catalog-filter-disclosure > summary:visible").click();
  await page.getByRole("checkbox", { name: "Тільки в наявності" }).check();
  await page.getByLabel("Ціна від").fill("175");
  await page.getByRole("button", { name: "Знайти", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Результати пошуку" })).toBeVisible();
  await expect(page.locator(".product-card")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Мангові чипси", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Скинути", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Усі товари" })).toBeVisible();
});

test("catalog empty search and stock filters can be cleared", async ({ page }) => {
  const results = page.getByRole("region", { name: "Результати пошуку", exact: true });
  const unknown = "неіснуючий товар";
  await openPublicPage(page, `/catalog?${new URLSearchParams({ q: unknown })}`);
  await expect(results.getByText(/товарів не знайдено/)).toBeVisible();
  await expect(page.locator(".product-card")).toHaveCount(0);

  const unavailable = "полуничні";
  await openPublicPage(page, `/catalog?${new URLSearchParams({ q: unavailable, available: "1" })}`);
  await expect(results.getByText(/товарів не знайдено/)).toBeVisible();
  await expect(page.locator(".product-card")).toHaveCount(0);
  await results.getByRole("link", { name: "Скинути фільтри", exact: true }).click();
  await expect(page.getByRole("link", { name: "Полуничні чипси", exact: true })).toBeVisible();
});

test("adding a product preserves quantity into the cart", async ({ page }) => {
  await openPublicPage(page, "/product/mango-chips");
  const increase = page.getByRole("button", { name: "Збільшити кількість" });
  await expect(increase).toBeEnabled();
  await increase.click();
  await expect(page.getByLabel("Кількість: 2")).toBeVisible();
  await page.getByRole("button", { name: "Додати до кошика" }).click();
  await expect(page.getByRole("button", { name: "Додано до кошика" })).toBeVisible();

  await openPublicPage(page, "/cart");
  await expect(page.getByRole("link", { name: "Мангові чипси" })).toBeVisible();
  await expect(page.locator(".cart-quantity input")).toHaveValue("2");
});

test("search suggestion fixture exercises the real catalog endpoint", async ({ request }) => {
  const matching = await request.get("/api/catalog-suggestions", { params: { q: "чипси" } });
  expect(matching.ok()).toBe(true);
  expect(await matching.json()).toEqual({
    items: [
      { id: "22222222-2222-4222-8222-222222222222", name: "Мангові чипси", slug: "mango-chips" },
      { id: "33333333-3333-4333-8333-333333333333", name: "Полуничні чипси", slug: "strawberry-chips" },
    ],
  });

  const missing = await request.get("/api/catalog-suggestions", { params: { q: "неіснуючий товар" } });
  expect(missing.ok()).toBe(true);
  expect(await missing.json()).toEqual({ items: [] });
});

test("home shortcuts, search suggestions and delivery information are usable", async ({ page }) => {
  await openPublicPage(page);
  await page.getByRole("link", { name: "Популярні товари", exact: true }).click();
  await expect(page).toHaveURL(/#home-products$/);
  await expect(page.getByRole("heading", { name: "Популярні товари" })).toBeInViewport();
  await expect(page.getByRole("navigation", { name: "Швидкий вибір категорії" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Добірка категорій" })).toBeAttached();
  await page.getByRole("button", { name: "Відкрити пошук" }).click();
  await page.getByRole("searchbox", { name: "Назва товару" }).fill("манго");
  await page.getByRole("list", { name: "Підказки пошуку" }).getByRole("link", { name: "Мангові чипси" }).click();
  await expect(page.getByRole("heading", { name: "Мангові чипси", level: 1 })).toBeVisible();
  await page.getByRole("contentinfo").getByRole("link", { name: "Доставка та оплата" }).click();
  await expect(page.getByRole("heading", { name: "Доставка та оплата" })).toBeVisible();
});

test("category navigation carries search and available filters", async ({ page }) => {
  await openPublicPage(page, "/catalog?q=манго&sort=price-asc&available=1");
  const categories = page.getByRole("navigation", { name: "Категорії товарів" });
  await categories.getByRole("link", { name: "Фруктові чипси" }).click();
  await expect(page).toHaveURL(/\/catalog\/fruit-chips\?/);
  const current = new URL(page.url());
  expect(current.pathname).toBe("/catalog/fruit-chips");
  expect(current.searchParams.get("q")).toBe("манго");
  expect(current.searchParams.get("sort")).toBe("price-asc");
  expect(current.searchParams.get("available")).toBe("1");
});

test("the product photo viewer supports arrows, Escape and focus restoration", async ({ page }) => {
  await openPublicPage(page, "/product/mango-chips");
  const open = page.getByRole("button", { name: "Відкрити фото: Мангові чипси" });
  await open.click();
  const viewer = page.getByRole("dialog", { name: "Фото товару: Мангові чипси" });
  await expect(viewer).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(viewer.getByText("2 / 2")).toBeVisible();
  await expect(viewer.getByRole("img", { name: "Тестове фото 2" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(viewer).not.toBeVisible();
  await expect(open).toBeFocused();
});

test("cart shows account discount and lets the owner undo clearing", async ({ context, page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await authenticateAsFixtureAdmin(context);
  await seedFixtureCart(page);
  await openPublicPage(page, "/cart");
  await expect(page.getByText(/Персональна знижка/)).toBeVisible();
  const clear = page.getByRole("button", { name: "Очистити кошик" });
  expect((await clear.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await clear.click();
  await expect(page.getByText("Видалити всі товари з кошика?")).toBeVisible();
  await page.getByRole("button", { name: "Так, очистити" }).click();
  await expect(page.getByRole("heading", { name: "Кошик порожній" })).toBeVisible();
  await expect(page.locator(".cart-empty").getByRole("link", { name: "Перейти до каталогу" })).toBeInViewport();
  await page.getByRole("button", { name: "Повернути до кошика" }).click();
  await expect(page.getByRole("link", { name: "Мангові чипси" })).toBeVisible();
  await expect(page.locator(".cart-quantity input")).toHaveValue("2");
});

test("showcase settings are admin-only and save permitted fixture changes", async ({ context, page }) => {
  await openPublicPage(page, "/admin/appearance");
  await expect(page).toHaveURL(/\/auth$/);
  await authenticateAsFixtureAdmin(context);
  await openPublicPage(page, "/admin/appearance");
  await expect(page.getByRole("heading", { name: "Оформлення магазину", level: 1 })).toBeVisible();
  const form = page.getByRole("form", { name: "Каталог: Фруктові чипси" });
  await form.getByLabel("Порядок").fill("2");
  await form.getByRole("button", { name: "Зберегти", exact: true }).click();
  await expect(form.getByRole("status")).toHaveText("Налаштування категорії збережено.");
});

test("the remaining stock limits quantity before adding", async ({ page }) => {
  await page.addInitScript((item) => {
    localStorage.setItem("dreamshop_cart_v1", JSON.stringify([{ ...item, quantity: 8 }]));
  }, fixtureCartItem);
  await openPublicPage(page, "/product/mango-chips");
  await expect(page.getByRole("status").filter({ hasText: "Можна додати ще 1 шт." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Збільшити кількість" })).toBeDisabled();
  await page.getByRole("button", { name: "Додати до кошика" }).click();
  await expect(page.getByRole("button", { name: "Додано до кошика" })).toBeDisabled();
  await expect(page.getByRole("status").filter({ hasText: "У кошику: 9 шт." })).toBeVisible();
});

test("the cart survives navigation when browser storage is blocked", async ({ page }) => {
  await page.addInitScript(() => {
    const getItem = Storage.prototype.getItem;
    const setItem = Storage.prototype.setItem;
    Storage.prototype.getItem = function (key) {
      if (key === "dreamshop_cart_v1") throw new Error("Storage blocked for this test");
      return getItem.call(this, key);
    };
    Storage.prototype.setItem = function (key, value) {
      if (key === "dreamshop_cart_v1") throw new Error("Storage blocked for this test");
      return setItem.call(this, key, value);
    };
  });
  await openPublicPage(page);
  await page.getByRole("button", { name: "Додати: Мангові чипси", exact: true }).click();
  await expect(page.getByRole("button", { name: "Додано до кошика: Мангові чипси", exact: true })).toBeVisible();
  await page.locator(".store-header").getByRole("link", { name: /^Кошик/ }).click();
  await expect(page.getByRole("dialog", { name: "Кошик", exact: true }).getByRole("link", { name: "Мангові чипси", exact: true })).toBeVisible();
});

test("cart inventory shows retry after a broken request without losing items", async ({ page }) => {
  await seedFixtureCart(page);
  let failed = false;
  await page.route("**/cart", async (route) => {
    const request = route.request();
    if (!failed && request.method() === "POST" && request.postData()?.includes(fixtureCartItem.id)) {
      failed = true;
      await route.abort("failed");
    } else {
      await route.continue();
    }
  });
  await openPublicPage(page, "/cart");
  await expect(page.getByRole("heading", { name: "Не вдалося оновити кошик" })).toBeVisible();
  await page.getByRole("button", { name: "Спробувати ще раз" }).click();
  await expect(page.getByRole("link", { name: "Мангові чипси" })).toBeVisible();
  await expect(page.locator(".cart-quantity input")).toHaveValue("2");
});

test("catalog and product favorite states share one snapshot", async ({ context, page }) => {
  await authenticateAsFixtureAdmin(context);
  let snapshotRequests = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && request.headers()["next-action"]) snapshotRequests++;
  });
  await openPublicPage(page, "/catalog");
  await expect(page.getByRole("button", { name: "Видалити Мангові чипси з обраного" }))
    .toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Додати Полуничні чипси до обраного" }))
    .toHaveAttribute("aria-pressed", "false");
  await page.getByRole("link", { name: "Мангові чипси", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Мангові чипси", level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Видалити Мангові чипси з обраного" }))
    .toHaveAttribute("aria-pressed", "true");
  expect(snapshotRequests).toBe(1);
});

test("guest favorite action returns to the product after sign-in", async ({ page }) => {
  await openPublicPage(page, "/product/mango-chips");
  const favorite = page.getByRole("button", { name: "Додати Мангові чипси до обраного" });
  await expect(favorite).toBeEnabled();
  await favorite.click();
  await expect.poll(() => new URL(page.url()).pathname).toBe("/auth");
  expect(new URL(page.url()).searchParams.get("next")).toBe("/product/mango-chips");
});

test("authenticated checkout opens the test confirmation and clears the cart", async ({
  context,
  page,
}) => {
  await authenticateAsFixtureAdmin(context);
  await page.addInitScript((item) => {
    if (!sessionStorage.getItem("dreamshop-checkout-test-seeded")) {
      localStorage.setItem("dreamshop_cart_v1", JSON.stringify([item]));
      sessionStorage.setItem("dreamshop-checkout-test-seeded", "1");
    }
  }, fixtureCartItem);
  await openPublicPage(page, "/checkout");

  const submit = page.getByRole("button", { name: "Підтвердити замовлення" });
  page.setDefaultNavigationTimeout(12_000);
  await expect(submit).toBeEnabled();
  if (!(await page.getByLabel("Прізвище").inputValue())) {
    await page.getByLabel("Прізвище").fill("Тестова");
  }
  let requests = 0;
  let releaseRequest!: () => void;
  const inFlight = new Promise<void>((resolve) => { releaseRequest = resolve; });
  await page.route("**/checkout", async (route) => {
    if (route.request().method() === "POST") {
      requests += 1;
      await inFlight;
    }
    await route.continue();
  });
  try {
    await submit.click();
    await expect.poll(() => requests).toBe(1);
    await expect(submit).toBeDisabled();
    await submit.evaluate((button: HTMLButtonElement) => button.click());
    expect(requests).toBe(1);
  } finally {
    releaseRequest();
  }
  await page.waitForURL("**/orders/88888888-8888-4888-8888-888888888888");
  expect(requests).toBe(1);
  await expect(page.getByRole("heading", { name: "Дякуємо, замовлення прийнято" })).toBeVisible();
  await expect.poll(() => page.evaluate(
    () => JSON.parse(localStorage.getItem("dreamshop_cart_v1") || "[]").length,
  )).toBe(0);
});

test("private storefront routes preserve the sign-in handoff", async ({ page }) => {
  for (const path of ["/checkout", "/account"]) {
    await openPublicPage(page, path);
    await expect(page).toHaveURL(/\/auth(?:\?|$)/);
    const currentUrl = new URL(page.url());
    expect(currentUrl.pathname).toBe("/auth");
    expect(currentUrl.searchParams.get("next")).toBe(path);
    await expect(
      page.getByRole("heading", { level: 1, name: "Раді бачити знову" }),
    ).toBeVisible();
  }
});

test("unauthenticated admin routes require sign-in", async ({ page }) => {
  await openPublicPage(page, "/admin");
  await expect(page).toHaveURL(/\/auth(?:\?|$)/);
  expect(new URL(page.url()).pathname).toBe("/auth");
  await expect(
    page.getByRole("heading", { level: 1, name: "Раді бачити знову" }),
  ).toBeVisible();
});

test("unknown routes show the Ukrainian root 404 page", async ({ page }) => {
  const response = await page.goto("/this-route-does-not-exist", {
    waitUntil: "domcontentloaded",
  });

  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { level: 1, name: "Сторінку не знайдено" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Перейти до каталогу" })).toBeVisible();
  const robotsDirectives = await page.locator('meta[name="robots"]').evaluateAll(
    (elements) => elements.map((element) => element.getAttribute("content")),
  );
  expect(robotsDirectives).toContain("noindex");
});

test("missing catalog entries do not advertise the homepage or invite indexing", async ({ page }) => {
  for (const path of ["/product/dreamshop-missing-item", "/catalog/dreamshop-missing-category"]) {
    await page.goto(path, { waitUntil: "load" });
    await expect(page.getByRole("heading", { name: "Сторінку не знайдено" })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    const directives = await page.locator('meta[name="robots"]').evaluateAll(
      (elements) => elements.map((element) => element.getAttribute("content") ?? ""),
    );
    expect(directives.length).toBeGreaterThan(0);
    expect(directives.every((directive) => directive.split(/,\s*/).includes("noindex"))).toBe(true);
  }
});

test("homepage canonical and sitemap use the production site URL", async ({ page }) => {
  await openPublicPage(page);

  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://dreamshop-next.vercel.app",
  );
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
    "content",
    "https://dreamshop-next.vercel.app",
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /^https:\/\/dreamshop-next\.vercel\.app\/opengraph-image(?:\?.+)?$/,
  );
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
    "content",
    "summary_large_image",
  );

  const openGraphImage = await page.request.get("/opengraph-image");
  expect(openGraphImage.ok()).toBe(true);
  expect(openGraphImage.headers()["content-type"]).toContain("image/png");

  const structuredData = await page
    .locator('script[type="application/ld+json"]')
    .evaluateAll((elements) =>
      elements.map((element) => JSON.parse(element.textContent ?? "{}")),
    );
  expect(structuredData).toContainEqual({
    "@context": "https://schema.org",
    "@type": "WebSite",
    inLanguage: "uk-UA",
    name: "DreamShop",
    url: "https://dreamshop-next.vercel.app",
  });

  const sitemap = await page.request.get("/sitemap.xml");

  expect(sitemap.ok()).toBe(true);
  const sitemapXml = await sitemap.text();
  expect(sitemapXml).toContain("https://dreamshop-next.vercel.app</loc>");
  expect(sitemapXml).toContain("https://dreamshop-next.vercel.app/catalog</loc>");
  expect(sitemapXml).toContain(
    "https://dreamshop-next.vercel.app/product/mango-chips</loc>",
  );
});

test("catalog query variants are noindexed and use clean canonicals", async ({ page }) => {
  for (const [path, canonical] of [
    ["/catalog?q=манго&sort=price-asc&page=1", "https://dreamshop-next.vercel.app/catalog"],
    [
      "/catalog/fruit-chips?available=1",
      "https://dreamshop-next.vercel.app/catalog/fruit-chips",
    ],
  ]) {
    await openPublicPage(page, path);

    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      canonical,
    );
  }
});

test("catalog and product links have page-specific social previews", async ({ page }) => {
  for (const [path, title] of [
    ["/catalog", "Каталог"],
    ["/catalog/fruit-chips", "Фруктові чипси"],
    ["/product/mango-chips", "Мангові чипси"],
  ]) {
    await openPublicPage(page, path);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      "content",
      `https://dreamshop-next.vercel.app${path}`,
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      `${title} - DreamShop`,
    );
    await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute(
      "content",
      `${title} - DreamShop`,
    );
  }
});

test("category and product pages expose truthful JSON-LD breadcrumbs", async ({ page }) => {
  for (const [path, expectedItems] of [
    [
      "/catalog/fruit-chips",
      [
        ["Каталог", "https://dreamshop-next.vercel.app/catalog"],
        ["Фруктові чипси", "https://dreamshop-next.vercel.app/catalog/fruit-chips"],
      ],
    ],
    [
      "/product/mango-chips",
      [
        ["Каталог", "https://dreamshop-next.vercel.app/catalog"],
        ["Фруктові чипси", "https://dreamshop-next.vercel.app/catalog/fruit-chips"],
        ["Мангові чипси", "https://dreamshop-next.vercel.app/product/mango-chips"],
      ],
    ],
  ] as const) {
    await openPublicPage(page, path);
    const structuredData = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((elements) =>
        elements.map((element) => JSON.parse(element.textContent ?? "{}")),
      );
    const breadcrumbs = structuredData.find(
      (schema) => schema["@type"] === "BreadcrumbList",
    );

    expect(breadcrumbs).toMatchObject({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: expectedItems.map(([name, item], index) => ({
        "@type": "ListItem",
        item,
        name,
        position: index + 1,
      })),
    });
  }
});

test("homepage uses showcase and popular catalog flags", async ({ page }) => {
  await openPublicPage(page);

  const showcase = page.locator("#home-categories");
  const popularProducts = page.locator(".store-home-products");

  await expect(
    showcase.getByRole("heading", { name: "Фруктові чипси" }),
  ).toBeVisible();
  await expect(showcase.getByText("Прихована категорія")).toHaveCount(0);
  await expect(
    popularProducts.getByRole("heading", { name: "Популярні товари" }),
  ).toBeVisible();
  await expect(
    popularProducts.getByRole("link", {
      exact: true,
      name: "Мангові чипси",
    }),
  ).toBeVisible();
  const mangoCard = popularProducts.locator(".product-card").filter({
    hasText: "Мангові чипси",
  });
  await expect(mangoCard.getByRole("link")).toHaveCount(1);
  await expect(
    popularProducts.getByRole("link", {
      exact: true,
      name: "Полуничні чипси",
    }),
  ).toHaveCount(0);
});

test("narrow homepage keeps header and hero controls separated", async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 900 });
  await openPublicPage(page);

  const menu = page.locator(".store-menu-toggle");
  const logo = page.locator(".store-logo-link");
  const headerActions = page.locator(".store-header-actions > a");
  const primaryAction = page.locator(".store-home-hero").getByRole("link", { name: "Популярні товари" });

  const [menuBox, logoBox, primaryBox] = await Promise.all([
    menu.boundingBox(),
    logo.boundingBox(),
    primaryAction.boundingBox(),
  ]);

  expect(menuBox).not.toBeNull();
  expect(logoBox).not.toBeNull();
  expect(primaryBox).not.toBeNull();
  await expect.poll(async () => {
    const [menuBounds, logoBounds] = await Promise.all([menu.boundingBox(), logo.boundingBox()]);
    return menuBounds && logoBounds ? logoBounds.x - menuBounds.x - menuBounds.width : -1;
  }).toBeGreaterThanOrEqual(12);
  await expect(logo).toHaveAttribute("href", "/#page-top");
  await expect(page.locator(".store-home-scroll")).toHaveCount(0);

  const actionBoxes = await headerActions.evaluateAll((actions) =>
    actions.map((action) => {
      const box = action.getBoundingClientRect();
      return { left: box.left, right: box.right };
    }),
  );
  for (let index = 1; index < actionBoxes.length; index += 1) {
    expect(actionBoxes[index].left - actionBoxes[index - 1].right).toBeGreaterThanOrEqual(6);
  }

  await expect(page.locator(".store-logo-link span")).toBeVisible();
  await expect.poll(() => page.locator(".store-home-eyebrow").evaluate((element) =>
    getComputedStyle(element, "::before").content,
  )).toBe("none");

  const backToTop = page.locator(".store-back-to-top");
  await expect(backToTop).toHaveAttribute("aria-hidden", "true");
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(backToTop).toHaveClass(/is-visible/);
  await backToTop.click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(1);

  await expectNoHorizontalOverflow(page, "/");
});

test("showcase keeps category media, label and destination in sync", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPublicPage(page);
  const showcase = page.locator("#home-categories:visible");
  const count = showcase.locator(".orange-category-showcase-step strong");
  const next = showcase.getByRole("button", { name: "Наступна категорія" });
  await expect(count).toHaveText("01");
  await expect(showcase.getByRole("heading", { name: "Фруктові чипси" })).toBeVisible();
  await expect(showcase.getByRole("link", {
    name: "Перейти до категорії Фруктові чипси",
  })).toHaveAttribute("href", "/catalog/fruit-chips");
  await expect(showcase.locator(".orange-category-showcase-central-media.is-active img"))
    .toHaveAttribute("src", /whole-orange/);

  await next.click();
  await expect(count).toHaveText("02");
  await expect(showcase.getByRole("heading", { name: "Сиропи" })).toBeVisible();
  const categoryLink = showcase.getByRole("link", { name: "Перейти до категорії", exact: true });
  await expect(categoryLink).toHaveAttribute("href", "/catalog/syrups");
  await expect(next).toHaveAttribute("aria-disabled", "false");
  await showcase.getByRole("link", { name: "До товарів" }).click();
  await expect(page).toHaveURL(/#home-products$/);
  await expect(page.getByRole("heading", { name: "Популярні товари" })).toBeInViewport();

  await showcase.evaluate(el => window.scrollTo({ top: scrollY + el.parentElement!.getBoundingClientRect().top + (el.parentElement!.offsetHeight - el.getBoundingClientRect().height) / 6, behavior: "instant" }));
  await expect(count).toHaveText("02");
  await showcase.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(count).toHaveText("01");
  await categoryLink.click();
  await expect(page.getByRole("heading", { level: 1, name: "Фруктові чипси" })).toBeVisible();
});

test("mobile category swipe changes scene without trapping vertical scroll", async ({ browser, browserName }) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: browserName !== "firefox",
  });
  try {
    await openPublicPage(page);
    const showcase = page.locator("#home-categories:visible");
    await showcase.scrollIntoViewIfNeeded();
    const canvas = showcase.locator(".orange-category-showcase-canvas");
    const count = showcase.locator(".orange-category-showcase-step strong");
    // A working button round-trip confirms the streamed client component is
    // hydrated before dispatching synthetic events that React cannot replay.
    await showcase.getByRole("button", { name: "Наступна категорія" }).click();
    await expect(count).toHaveText("02");
    await showcase.getByRole("button", { name: "Попередня категорія" }).click();
    await expect(count).toHaveText("01");

    const swipe = (x: number, y: number) => canvas.evaluate((element, end) => {
      const emit = (name: string, clientX: number, clientY: number) => {
        const point = { identifier: 1, target: element, clientX, clientY };
        // The handlers require only the two TouchList fields below. Chromium
        // supports creating native touches; other engines may expose neither
        // constructor (or expose one that cannot be constructed).
        let event: Event;
        try {
          const changedTouches = [new Touch(point)];
          event = new TouchEvent(name, {
            bubbles: true,
            cancelable: true,
            composed: true,
            touches: name === "touchend" ? [] : changedTouches,
            changedTouches,
          });
        } catch {
          event = new Event(name, { bubbles: true, cancelable: true, composed: true });
          Object.defineProperties(event, {
            touches: { value: name === "touchend" ? [] : [point] },
            changedTouches: { value: [point] },
          });
        }
        element.dispatchEvent(event);
        return event;
      };
      emit("touchstart", 260, 400);
      const move = emit("touchmove", end.x, end.y);
      emit("touchend", end.x, end.y);
      return move.defaultPrevented;
    }, { x, y });
    expect(await swipe(242, 260)).toBe(false);
    await expect(count).toHaveText("01");
    await swipe(130, 393);
    await expect(count).toHaveText("02");
    await expect(showcase.getByRole("link", { name: "Перейти до категорії", exact: true }))
      .toHaveAttribute("href", "/catalog/syrups");
  } finally {
    await page.close();
  }
});

test("password fields expose an accessible visibility toggle", async ({ page }) => {
  await openPublicPage(page, "/auth");
  await page.waitForLoadState("load");

  const password = page.locator('input[name="password"]');
  const toggle = page.getByRole("button", { name: "Показати пароль" });
  await expect(password).toHaveAttribute("type", "password");
  await toggle.click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(page.getByRole("button", { name: "Приховати пароль" })).toBeVisible();
});

test("Telegram provider keeps login and registration intents distinct", async ({ page }) => {
  await openPublicPage(page, "/auth");
  await expect(page.getByRole("link", { name: "Продовжити з Telegram" })).toHaveAttribute(
    "href",
    "https://t.me/DreamShopAuthBot?start=login",
  );

  await openPublicPage(page, "/auth?mode=register");
  await expect(page.getByRole("link", { name: "Продовжити з Telegram" })).toHaveAttribute(
    "href",
    "https://t.me/DreamShopAuthBot?start=register",
  );

  const token = "a".repeat(43);
  await openPublicPage(page, `/auth/telegram#token=${token}&mode=login`);
  await expect(page.getByLabel("Новий пароль")).toHaveCount(0);
  await expect(
    page.getByText("Сервіс Telegram повернув некоректну відповідь."),
  ).toBeVisible();

  await openPublicPage(
    page,
    `/auth/telegram?flow=register#token=${token}&mode=register`,
  );
  await expect(page.getByLabel("Новий пароль")).toBeVisible();
});

test("mobile menu is keyboard-accessible and respects reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openPublicPage(page);

  const skipLink = page.getByRole("link", { name: "Перейти до основного вмісту" });
  await skipLink.focus();
  await skipLink.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();

  const menuToggle = page.locator(".store-menu-toggle");
  await expect(menuToggle).toBeEnabled();
  await menuToggle.focus();
  await expect(menuToggle).toBeFocused();
  await menuToggle.press("Enter");

  await expect(menuToggle).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#store-mobile-navigation")).toHaveClass(/is-open/);
  await expect(page.getByRole("button", { name: "Закрити меню" }).last()).toBeFocused();
  await expect.poll(() => page.evaluate(
    () => document.querySelector("#main-content")?.hasAttribute("inert") ?? false,
  )).toBe(true);

  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("link", { name: "Мій акаунт" }).last()).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Закрити меню" }).last()).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(menuToggle).toHaveAttribute("aria-expanded", "false");
  await expect(menuToggle).toBeFocused();
  await expect.poll(() => page.evaluate(
    () => document.querySelector("#main-content")?.hasAttribute("inert") ?? false,
  )).toBe(false);
});

test("mobile admin navigation shows every primary section without horizontal scrolling", async ({
  context,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await authenticateAsFixtureAdmin(context);
  await openPublicPage(page, "/admin/dashboard");

  const navigation = page.getByRole("navigation", {
    name: "Адміністративна навігація",
  });
  const links = navigation.getByRole("link");

  await expect(links).toHaveCount(4);
  for (const link of await links.all()) {
    await expect(link).toBeVisible();
    const box = await link.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
  }

  const dimensions = await navigation.evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth + 1);
  await expectNoHorizontalOverflow(page, "/admin/dashboard");
});

test("mobile checkout keeps recipient fields before the order summary", async ({
  context,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await authenticateAsFixtureAdmin(context);
  await seedFixtureCart(page);
  await openPublicPage(page, "/checkout");

  const fields = page.locator(".checkout-fields");
  const summary = page.locator(".checkout-summary");
  const [fieldsBox, summaryBox] = await Promise.all([
    fields.boundingBox(),
    summary.boundingBox(),
  ]);

  expect(fieldsBox?.y).toBeLessThan(summaryBox?.y ?? 0);
  const firstName = page.getByLabel("Ім’я");
  await expect(firstName).toBeVisible();
  expect((await firstName.boundingBox())?.y).toBeLessThan(450);
  await expect(firstName).toHaveCSS("font-size", "16px");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("font-size", "32px");
  const toggle = page.getByRole("button", { name: "Обрати зі списку" });
  expect((await toggle.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  const business = page.getByRole("checkbox", { name: "Замовляю для закладу" });
  const establishment = page.getByRole("textbox", { name: /Назва закладу/ });
  await expect(establishment).not.toBeVisible();
  await business.check();
  await expect(establishment).toBeEditable();
  await expect(establishment).not.toHaveAttribute("required", "");
  await business.uncheck();
  await expect(establishment).not.toBeVisible();
  await expectNoHorizontalOverflow(page, "/checkout");
});


test("a shipped order links to official tracking without sending the number", async ({ context, page }) => {
  await authenticateAsFixtureAdmin(context);
  await openPublicPage(page, "/orders/99999999-9999-4999-8999-999999999999");
  await expect(page.getByRole("heading", { name: "Замовлення відправлено" })).toBeVisible();
  await expect(page.getByRole("main").getByText("00000000000000", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Копіювати номер" })).toBeVisible();
  const tracking = page.getByRole("link", { name: "Відстежити в Новій пошті" });
  await expect(tracking).toHaveAttribute("href", "https://tracking.novaposhta.ua/#/uk/");
  await expect(tracking).toHaveAttribute("rel", "noreferrer");
});

test("the account order history filters recent orders and can reset", async ({ context, page }) => {
  await authenticateAsFixtureAdmin(context);
  await openPublicPage(page, "/account");
  const history = page.getByRole("region", { name: "Мої замовлення" });
  await expect(history.getByRole("link", { name: "Відкрити замовлення №1042", exact: true })).toBeVisible();
  await history.getByRole("link", { name: "Завершені" }).click();
  await expect(history.getByText("Немає замовлень у цій групі.")).toBeVisible();
  await history.getByRole("link", { name: "Активні" }).click();
  await expect(history.getByRole("link", { name: "Відкрити замовлення №1042", exact: true })).toBeVisible();
  await history.getByRole("link", { name: "Усі", exact: true }).click();
  await expect(history.getByRole("link", { name: "Усі", exact: true })).toHaveAttribute("aria-current", "true");
});

test("Nova Poshta lookup switches from branches to lockers and handles an outage", async ({ context, page }) => {
  test.setTimeout(25_000);
  await authenticateAsFixtureAdmin(context);
  await seedFixtureCart(page);
  await page.route("**/delivery/nova-poshta/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const headers = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "authorization",
      "access-control-allow-methods": "GET, OPTIONS",
    };
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers });
    } else if (url.pathname.endsWith("/cities")) {
      const query = url.searchParams.get("q");
      await route.fulfill(query === "Немає звʼязку"
        ? { status: 503, headers, json: {} }
        : { headers, json: { cities: [
          { ref: "city-fixture", name: "Одеса" },
          ...Array.from({ length: 8 }, (_, index) => ({ ref: `city-${index}`, name: `Одеський район, варіант ${index + 1}` })),
        ] } });
    } else {
      expect(url.searchParams.get("cityRef")).toBe("city-fixture");
      const locker = url.searchParams.get("type") === "locker";
      await route.fulfill({ headers, json: { warehouses: [{
        ref: locker ? "locker-fixture" : "branch-fixture",
        kind: locker ? "locker" : "branch",
        name: locker ? "Поштомат №99" : "Відділення №11",
        number: locker ? "99" : "11",
      }] } });
    }
  });

  await openPublicPage(page, "/checkout");
  await page.getByRole("button", { name: "Обрати зі списку" }).click();
  const city = page.getByLabel("Місто або населений пункт", { exact: true });
  await city.fill("Од");
  const cities = page.getByRole("region", { name: "Знайдені населені пункти" });
  await expect(cities.getByRole("button", { name: "Одеса" })).toBeVisible();
  expect(await cities.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  await cities.focus();
  await expect(cities).toBeFocused();
  const axe = await new AxeBuilder({ page }).include("#nova-poshta-cities").withRules(["scrollable-region-focusable"]).analyze();
  expect(axe.violations).toEqual([]);
  await city.press("ArrowDown");
  await expect(cities.getByRole("button", { name: "Одеса" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Відділення №11" })).toBeVisible();
  await page.getByRole("button", { name: "Поштомат", exact: true }).click();
  const lockers = page.getByRole("region", { name: "Знайдені поштомати" });
  await expect(lockers.getByRole("button", { name: "Поштомат №99" })).toBeVisible();
  await lockers.focus();
  await page.keyboard.press("ArrowDown");
  await expect(lockers.getByRole("button", { name: "Поштомат №99" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Поштомат обрано.")).toBeVisible();

  await city.fill("Немає звʼязку");
  await expect(page.getByText("Не вдалося завантажити міста. Скористайтеся ручним введенням.")).toBeVisible();
  await page.getByRole("button", { name: "Ввести вручну" }).click();
  await expect(page.getByRole("textbox", { name: "Місто", exact: true })).toBeEditable();
  await expect(page.getByRole("textbox", { name: "Поштомат", exact: true })).toBeEditable();
});

test("closing the image viewer restores keyboard focus when the photo fails", async ({ page }) => {
  await page.route("**/media/fixture/chips-2.webp", (route) => route.fulfill({ status: 404, body: "" }));
  await openPublicPage(page, "/product/mango-chips");

  await page.getByRole("button", { name: "Відкрити фото: Мангові чипси" }).click();
  const viewer = page.getByRole("dialog", { name: "Фото товару: Мангові чипси" });
  await viewer.getByRole("button", { name: "Наступне фото у перегляді" }).click();
  await expect(viewer.getByText("Не вдалося завантажити фото")).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(viewer).not.toBeVisible();
  await expect(page.getByRole("button", { name: "Наступне фото", exact: true })).toBeFocused();
});
