import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const host = "127.0.0.1";
const mockPort = 9999;
const webPort = 3012;

const category = {
  description: "Стиглі фрукти без зайвого.",
  id: "11111111-1111-4111-8111-111111111111",
  is_active: true,
  media: [],
  name: "Фруктові чипси",
  show_in_showcase: true,
  slug: "fruit-chips",
  sort_order: 1,
};

const hiddenCategory = {
  description: "Ця категорія не повинна з'являтися на головній.",
  id: "99999999-9999-4999-8999-999999999999",
  is_active: true,
  media: [],
  name: "Прихована категорія",
  show_in_showcase: false,
  slug: "hidden-category",
  sort_order: 2,
};

const syrupCategory = {
  description: "Сиропи для напоїв.",
  id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
  is_active: true,
  media: [],
  name: "Сиропи",
  show_in_showcase: true,
  slug: "syrups",
  sort_order: 3,
};

const categories = [category, hiddenCategory, syrupCategory];
// Optional visual fixture. Keep the standard two-category tests and production flags intact.
if (process.env.DREAMSHOP_SHOWCASE_PREVIEW === "1") {
  for (const [slug, name] of [
    ["fruit-powders", "Фруктові пудри"], ["sweets", "Солодощі"],
    ["dried-flowers", "Сухоцвіти"], ["natural-cha", "Натуральні чаї"],
    ["decorations", "Прикраси для коктейлів"],
  ]) {
    const n = categories.length + 1;
    categories.push({ ...category, id: `11111111-1111-4111-8111-11111111111${n}`, slug, name, sort_order: n });
  }
}

const products = [
  {
    category: {
      id: category.id,
      is_active: true,
      name: category.name,
      slug: category.slug,
    },
    description: "Хрумкі мангові скибочки для перекусу та коктейлів.",
    id: "22222222-2222-4222-8222-222222222222",
    category_id: category.id,
    created_at: "2026-08-20T09:00:00.000Z",
    images: [],
    in_stock: true,
    ingredients: ["манго"],
    is_active: true,
    is_popular: true,
    media: [
      { object_key: "fixture/chips.webp", alt_text: "Тестове фото 1", sort_order: 0 },
      { object_key: "fixture/chips-2.webp", alt_text: "Тестове фото 2", sort_order: 1 },
    ],
    name: "Мангові чипси",
    organic: true,
    original_price: 220,
    price: 180,
    slug: "mango-chips",
    sort_order: 1,
    stock_quantity: 9,
    weight: "50 г",
  },
  {
    category: {
      id: category.id,
      is_active: true,
      name: category.name,
      slug: category.slug,
    },
    description: "Полуничні скибочки, які тимчасово закінчилися.",
    id: "33333333-3333-4333-8333-333333333333",
    category_id: category.id,
    created_at: "2026-08-19T09:00:00.000Z",
    images: [],
    in_stock: false,
    ingredients: ["полуниця"],
    is_active: true,
    is_popular: false,
    media: [],
    name: "Полуничні чипси",
    organic: true,
    original_price: null,
    price: 175,
    slug: "strawberry-chips",
    sort_order: 2,
    stock_quantity: 0,
    weight: "50 г",
  },
  {
    category: {
      id: syrupCategory.id,
      is_active: true,
      name: syrupCategory.name,
      slug: syrupCategory.slug,
    },
    category_id: syrupCategory.id,
    created_at: "2026-08-18T09:00:00.000Z",
    description: "Сироп для тестового каталогу.",
    id: "77777777-7777-4777-8777-777777777777",
    in_stock: true,
    ingredients: [],
    is_active: true,
    is_popular: false,
    media: [],
    name: "Сироп Жасмин",
    organic: false,
    original_price: 170,
    exclude_from_discounts: process.env.DREAMSHOP_BUNDLES_ENABLED !== "true",
    price: 155,
    slug: "syrup-жасмин",
    sort_order: 3,
    stock_quantity: 7,
    weight: "250 мл",
  },
];
if (process.env.DREAMSHOP_SHOWCASE_PREVIEW === "1") {
  categories.slice(3).forEach((row, i) => {
    products.push({ ...products[0], category: row, category_id: row.id, is_popular: false,
      id: `22222222-2222-4222-8222-22222222223${i}`, slug: row.slug + "-preview", name: row.name });
  });
}


const fixtureAdmin = {
  app_metadata: { role: "admin" },
  aud: "authenticated",
  created_at: "2026-01-01T00:00:00.000Z",
  email: "admin@fixture.invalid",
  id: "44444444-4444-4444-8444-444444444444",
  role: "authenticated",
  user_metadata: { first_name: "Олена" },
};

const profile = {
  avatar_url: null,
  contact_phone: "+380670000000",
  created_at: fixtureAdmin.created_at,
  discount_percent: 5,
  email: fixtureAdmin.email,
  first_name: "Олена",
  id: fixtureAdmin.id,
  last_name: "Тестова",
  phone: "+380670000000",
  role: "admin",
};

const customerProfile = {
  ...profile,
  discount_percent: 7,
  email: "customer@fixture.invalid",
  first_name: "Марія",
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  last_name: "Клієнт",
  role: "customer",
};

const address = {
  city: "Одеса",
  delivery_details: "Відділення №1",
  delivery_method: "post_office",
  establishment_name: null,
  first_name: "Олена",
  id: "55555555-5555-4555-8555-555555555555",
  is_default: true,
  is_private_person: true,
  label: "Основна адреса",
  last_name: "Тестова",
  phone: "+380670000000",
  user_id: fixtureAdmin.id,
};

const order = {
  contact_for_clarification: false,
  created_at: "2026-08-20T10:30:00.000Z",
  customer_first_name: "Олена",
  customer_last_name: "Тестова",
  customer_note: "Без дзвінка",
  customer_phone: "+380670000000",
  delivery_amount: 0,
  delivery_city: "Одеса",
  delivery_details: "Відділення №1",
  delivery_method: "post_office",
  discount_amount: 18,
  establishment_name: null,
  id: "66666666-6666-4666-8666-666666666666",
  is_private_person: true,
  items: [
    {
      count: 1,
      id: "77777777-7777-4777-8777-777777777777",
      product_image_object_key: null,
      product_name: "Мангові чипси",
      product_slug: "mango-chips",
      product: products[0],
      quantity: 2,
      unit_price: 180,
    },
  ],
  order_number: 1042,
  payment_method: "cash_on_delivery",
  status: "processing",
  subtotal: 360,
  total: 342,
  tracking_number: null,
  user_id: fixtureAdmin.id,
};

const testCheckoutOrder = {
  ...order,
  id: "88888888-8888-4888-8888-888888888888",
  order_number: 1043,
  status: "pending",
};

const promotionBundle = {
  id: "a1414141-1414-4414-8414-141414141414",
  kind: "bundle",
  label: "Тестова добірка",
  percent: 10,
  product_ids: [products[0].id, products[2].id],
  code: null,
  enabled: true,
};
const testPromotionOrder = {
  ...testCheckoutOrder,
  id: "a1515151-1515-4515-8515-151515151515",
  order_number: 1045,
  discount_amount: 83.75,
  subtotal: 335,
  total: 251.25,
};

const shippedOrder = {
  ...order,
  id: "99999999-9999-4999-8999-999999999999",
  order_number: 1044,
  status: "shipped",
  tracking_number: "00000000000000",
};

const notification = {
  body: "Замовлення №1042 прийнято в обробку.",
  created_at: "2026-08-20T10:35:00.000Z",
  id: "88888888-8888-4888-8888-888888888888",
  order_id: order.id,
  read_at: null,
  title: "Статус замовлення оновлено",
  user_id: fixtureAdmin.id,
};

function sendJson(response, body, total = Array.isArray(body) ? body.length : 1) {
  response.writeHead(200, {
    "access-control-allow-origin": "*",
    "content-range": total ? `0-${total - 1}/${total}` : "*/0",
    "content-type": "application/json",
  });
  response.end(JSON.stringify(body));
}

function matchingProducts(searchParams) {
  const slug = searchParams.get("slug");
  const idFilter = searchParams.get("id");
  const categoryId = searchParams.get("category_id");
  const isPopular = searchParams.get("is_popular");
  const name = searchParams.get("name")?.replace(/^ilike\.%|%$/g, "").toLowerCase();
  const searchOr = searchParams.getAll("or").find((value) => value.startsWith("(name.ilike.%"));
  const searchText = searchOr?.match(/^\(name\.ilike\.%(.*)%,description\.ilike\.%.*%\)$/)?.[1]
    ?.replace(/\\([\\%_])/g, "$1").toLowerCase();
  const prices = searchParams.getAll("price");
  const availableOnly = searchParams.get("in_stock") === "eq.true";
  const activeOnly = searchParams.get("is_active") === "eq.true";
  const activeCategoryOnly = searchParams.get("category.is_active") === "eq.true";
  const excludedId = idFilter?.startsWith("neq.")
    ? idFilter.replace("neq.", "")
    : null;
  const exactId = idFilter?.startsWith("eq.")
    ? idFilter.replace("eq.", "")
    : null;

  const includedIds = idFilter?.startsWith("in.(") && idFilter.endsWith(")")
    ? new Set(idFilter.slice(4, -1).split(","))
    : null;

  return products.filter((product) => {
    if (includedIds && !includedIds.has(product.id)) return false;
    if (categoryId && product.category_id !== categoryId.replace("eq.", "")) return false;
    if (isPopular && product.is_popular !== (isPopular === "eq.true")) return false;
    if (slug && product.slug !== slug.replace("eq.", "")) return false;
    if (name && !product.name.toLowerCase().includes(name)) return false;
    if (searchText && ![product.name, product.description].some((value) =>
      value?.toLowerCase().includes(searchText))) return false;
    if (availableOnly && !product.in_stock) return false;
    if (activeOnly && !product.is_active) return false;
    if (activeCategoryOnly && !product.category.is_active) return false;
    for (const price of prices) {
      if (price.startsWith("gte.") && product.price < Number(price.slice(4))) return false;
      if (price.startsWith("lte.") && product.price > Number(price.slice(4))) return false;
    }
    if (exactId && product.id !== exactId) return false;
    return product.id !== excludedId;
  });
}

function hasBearerToken(request) {
  const authorization = request.headers.authorization;
  return Boolean(authorization?.startsWith("Bearer ") && authorization.split(".").length === 3);
}

function fixtureUser(request) {
  if (!hasBearerToken(request)) return null;
  try {
    const [, jwt] = request.headers.authorization.split(" ");
    const { sub } = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString());
    if (sub === fixtureAdmin.id) return fixtureAdmin;
    if (typeof sub === "string" && /^b2000001-0000-4000-8000-[0-9a-f]{12}$/.test(sub)) return {
      ...fixtureAdmin,
      email: `business-${sub.slice(-12)}@fixture.invalid`,
      id: sub,
      app_metadata: { role: "customer" },
      user_metadata: { first_name: customerProfile.first_name },
    };
    if (sub === customerProfile.id) return {
      ...fixtureAdmin,
      email: customerProfile.email,
      id: customerProfile.id,
      app_metadata: { role: "customer" },
      user_metadata: { first_name: customerProfile.first_name },
    };
  } catch {}
  return null;
}

const reviewRows = [];
const businessRows = [];
const fixtureRestockSubscriptions = new Set();
const communityFixture = process.env.DREAMSHOP_COMMUNITY_ENABLED === "1";
let restockDelivered = false;
const restockNotification = {
  ...notification,
  id: "b1000000-0000-4000-8000-000000000001",
  order_id: null,
  title: "Товар знову в наявності",
  body: "Полуничні чипси знову в наявності.",
  data: { kind: "product_restock", product_slug: "strawberry-chips" },
};

function fixtureError(response, status, code) {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify({ code, message: "Fixture request rejected" }));
}

let accountClockFailures = 0;
const fixturePromo = { label: "Персональний промокод", percent: 25, ends_at: null };
const fixturePromoClaimed = new Set();
let promoDraft = null;
let savedPromotionOrder = null;

async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString() || "{}");
}

const editorialRows = [];
let editorialSequence = 0;

const mockSupabase = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://${host}:${mockPort}`);

  if (url.pathname === "/rest/v1/business_applications") {
    const user = fixtureUser(request);
    if (!user) return fixtureError(response, 403, "42501");
    const rows = businessRows.filter((row) =>
      (user.id === fixtureAdmin.id || row.user_id === user.id) &&
      ["id", "user_id", "status"].every((key) =>
        !url.searchParams.has(key) || url.searchParams.get(key) === `eq.${row[key]}`
      )
    ).reverse();
    const offset = Number(url.searchParams.get("offset") ?? 0);
    const limit = Number(url.searchParams.get("limit") ?? rows.length);
    return sendJson(response, rows.slice(offset, offset + limit), rows.length);
  }

  if (url.pathname === "/rest/v1/rpc/submit_business_application" && request.method === "POST") {
    const user = fixtureUser(request);
    if (!user || user.id === fixtureAdmin.id) return fixtureError(response, 403, "42501");
    if (businessRows.some((row) => row.user_id === user.id && row.status !== "rejected")) {
      return fixtureError(response, 409, "23505");
    }
    const { fields } = await readJson(request);
    const id = `b2000000-0000-4000-8000-${String(businessRows.length + 1).padStart(12, "0")}`;
    businessRows.push({
      ...fields, id, user_id: user.id, application_number: businessRows.length + 1, status: "pending", discount_percent: null,
      reviewer_note: null, notification_status: "pending", created_at: new Date().toISOString(), reviewed_at: null,
    });
    return sendJson(response, id);
  }

  if (url.pathname === "/rest/v1/rpc/moderate_business_application" && request.method === "POST") {
    if (fixtureUser(request)?.id !== fixtureAdmin.id) return fixtureError(response, 403, "42501");
    const { application_id, decision, percent, note } = await readJson(request);
    const row = businessRows.find((row) => row.id === application_id && row.status === "pending");
    if (!row) return fixtureError(response, 404, "P0002");
    if (decision !== "approved" && decision !== "rejected") return fixtureError(response, 400, "22023");
    Object.assign(row, {
      status: decision, discount_percent: percent, reviewer_note: note, reviewed_at: new Date().toISOString(),
    });
    return sendJson(response, null);
  }

  if (communityFixture && url.pathname === "/rest/v1/rpc/set_product_stock" && request.method === "POST") {
    if (fixtureUser(request)?.id !== fixtureAdmin.id) return fixtureError(response, 403, "42501");
    const { p_product_id, p_expected_stock, p_new_stock } = await readJson(request);
    const product = products.find(({ id }) => id === p_product_id);
    if (!product || product.stock_quantity !== p_expected_stock || !Number.isInteger(p_new_stock)) {
      sendJson(response, false);
      return;
    }
    const wasUnavailable = !product.in_stock;
    product.stock_quantity = p_new_stock;
    product.in_stock = p_new_stock > 0;
    if (wasUnavailable && product.in_stock && fixtureRestockSubscriptions.delete(`${customerProfile.id}:${product.id}`)) restockDelivered = true;
    sendJson(response, true);
    return;
  }

  if (url.pathname === "/media/fixture/chips.webp" || url.pathname === "/media/fixture/chips-2.webp") {
    const file = url.pathname.endsWith("chips-2.webp") ? "chips-2.webp" : "chips.webp";
    const bytes = await readFile(new URL(`../public/showcase/orange/${file}`, import.meta.url));
    response.writeHead(200, { "content-type": "image/webp" });
    response.end(bytes);
    return;
  }

  if (url.pathname === "/rest/v1/site_settings" && request.method === "GET") {
    const flags = url.searchParams.get("key") ?? "";
    sendJson(response, communityFixture && flags.includes("community.reviews") ? [
      { key: "community.reviews", value: true },
      { key: "community.review_photos", value: false },
      { key: "community.restock", value: true },
    ] : []);
    return;
  }

  if (communityFixture && url.pathname === "/rest/v1/order_items" && url.searchParams.has("order.status")) {
    if (fixtureUser(request)?.id === customerProfile.id && url.searchParams.get("product_id") === `eq.${products[0].id}`) {
      if (reviewRows.some((row) => row.reviewer_id === customerProfile.id && row.product_id === products[0].id)) {
        fixtureError(response, 400, "fixture_purchase_lookup_down");
      } else sendJson(response, [{ id: 1, order: { id: order.id } }]);
    } else sendJson(response, []);
    return;
  }

  if (communityFixture && url.pathname === "/rest/v1/rpc/my_product_review") {
    const user = fixtureUser(request);
    const { p_product_id } = await readJson(request);
    const own = user && reviewRows.find((row) => row.reviewer_id === user.id && row.product_id === p_product_id);
    sendJson(response, own ? [{ id: own.id, moderation_status: own.moderation_status, has_photo: own.has_photo }] : []);
    return;
  }

  if (communityFixture && url.pathname === "/rest/v1/product_reviews") {
    const user = fixtureUser(request);
    const isAdmin = user?.id === fixtureAdmin.id;
    const productId = url.searchParams.get("product_id")?.replace(/^eq\./, "");
    const id = url.searchParams.get("id")?.replace(/^eq\./, "");
    const status = url.searchParams.get("moderation_status")?.replace(/^eq\./, "");
    const match = reviewRows.find((row) => row.id === id && (!status || row.moderation_status === status));
    if (request.method === "POST") {
      const data = await readJson(request);
      if (user?.id !== customerProfile.id || data.product_id !== products[0].id) return fixtureError(response, 403, "42501");
      if (reviewRows.some((row) => row.reviewer_id === user.id && row.product_id === data.product_id)) {
        return fixtureError(response, 409, "23505");
      }
      reviewRows.push({ ...data, reviewer_id: user.id, created_at: "2026-12-21T00:00:00Z", moderation_status: "pending" });
      sendJson(response, []);
    } else if (request.method === "PATCH") {
      const data = await readJson(request);
      if (!isAdmin || !match) return fixtureError(response, 403, "42501");
      match.moderation_status = data.moderation_status;
      sendJson(response, { id: match.id });
    } else if (request.method === "DELETE") {
      if (!match || match.reviewer_id !== user?.id) return fixtureError(response, 403, "42501");
      reviewRows.splice(reviewRows.indexOf(match), 1);
      sendJson(response, { id: match.id });
    } else {
      const rows = reviewRows.filter((row) => (isAdmin || row.moderation_status === "published") &&
        (!status || row.moderation_status === status) && (!productId || row.product_id === productId) && (!id || row.id === id));
      sendJson(response, rows);
    }
    return;
  }

  if (communityFixture && url.pathname === "/rest/v1/product_restock_subscriptions") {
    const user = fixtureUser(request);
    if (user?.id !== customerProfile.id) return fixtureError(response, 403, "42501");
    const productId = request.method === "POST" ? (await readJson(request)).product_id
      : url.searchParams.get("product_id")?.replace(/^eq\./, "");
    const key = `${user.id}:${productId}`;
    if (request.method === "POST") {
      if (productId !== products[1].id) return fixtureError(response, 403, "42501");
      if (fixtureRestockSubscriptions.has(key)) return fixtureError(response, 409, "23505");
      fixtureRestockSubscriptions.add(key);
      sendJson(response, []);
    } else if (request.method === "DELETE") {
      fixtureRestockSubscriptions.delete(key);
      sendJson(response, []);
    } else sendJson(response, fixtureRestockSubscriptions.has(key) ? [{ product_id: productId }] : []);
    return;
  }

  if (url.pathname === "/rest/v1/site_settings" && request.method === "POST") {
    const fragments = [];
    for await (const fragment of request) fragments.push(fragment);
    const received = JSON.parse(Buffer.concat(fragments).toString("utf8"));
    const item = Array.isArray(received) ? received[0] : received;
    if (!hasBearerToken(request) || !["home.appearance.v1"].includes(item?.key)) {
      response.writeHead(403, { "content-type": "application/json" });
      response.end(JSON.stringify({ message: "Fixture access denied" }));
      return;
    }
    sendJson(response, []);
    return;
  }

  if (url.pathname === "/rest/v1/categories" && request.method === "PATCH") {
    const id = url.searchParams.get("id")?.replace("eq.", "");
    const category = hasBearerToken(request) && categories.find((entry) => entry.id === id);
    await new Promise((resolve) => { request.once("end", resolve); request.resume(); });
    sendJson(response, category ? [{ id }] : []);
    return;
  }

  if (url.pathname === "/rest/v1/categories") {
    const showInShowcase = url.searchParams.get("show_in_showcase");
    const slug = url.searchParams.get("slug");
    const categoryId = url.searchParams.get("id");
    const isActive = url.searchParams.get("is_active");
    const rows = categories.filter((item) => {
      if (showInShowcase && item.show_in_showcase !== (showInShowcase === "eq.true")) {
        return false;
      }
      if (slug && item.slug !== slug.replace("eq.", "")) return false;
      if (categoryId && item.id !== categoryId.replace("eq.", "")) return false;
      if (isActive && item.is_active !== (isActive === "eq.true")) return false;

      return true;
    });
    const includeProducts = url.searchParams.get("select")?.includes("showcase_products:");
    sendJson(response, includeProducts ? rows.map((row) => ({
      ...row,
      showcase_products: products.filter((product) => product.category_id === row.id && product.is_active).slice(0, 4),
    })) : rows);
    return;
  }

  if (url.pathname === "/rest/v1/products") {
    const rows = matchingProducts(url.searchParams);
    // Use the same fixture data for the real typeahead route; honor its ordering and limit.
    if (url.searchParams.get("order") === "in_stock.desc,name.asc") {
      rows.sort((a, b) => Number(b.in_stock) - Number(a.in_stock) || a.name.localeCompare(b.name, "uk"));
      const limit = Number(url.searchParams.get("limit") ?? rows.length);
      sendJson(response, rows.slice(0, limit), rows.length);
    } else {
      sendJson(response, rows, rows.length);
    }
    return;
  }

  if (url.pathname === "/rest/v1/profiles") {
    const clockMode = process.env.MOCK_ACCOUNT_CLOCK_MODE;
    if (url.searchParams.get("select")?.includes("contact_phone,avatar_url,discount_percent,role") &&
        (clockMode === "persistent" || (clockMode === "once" && accountClockFailures === 0))) {
      accountClockFailures += 1;
      response.writeHead(401, { "content-type": "application/json" });
      response.end(JSON.stringify({ code: "PGRST303", message: "JWT issued at future" }));
      return;
    }
    const exactId = url.searchParams.get("id")?.replace("eq.", "");
    const rows = exactId
      ? [profile, customerProfile].filter((item) => item.id === exactId)
      : [customerProfile];
    sendJson(response, rows, rows.length);
    return;
  }

  if (url.pathname === "/rest/v1/customer_addresses") {
    sendJson(response, [address]);
    return;
  }

  if (url.pathname === "/health") {
    return sendJson(response, { status: "ok" });
  }

  if (url.pathname === "/admin/health") {
    if (fixtureUser(request)?.id !== fixtureAdmin.id) return fixtureError(response, 403, "42501");
    return sendJson(response, { status: "ok", services: { telegram: true, telegramOrders: false } });
  }

  if (url.pathname === "/rest/v1/rpc/set_customer_discount" && request.method === "POST") {
    if (fixtureUser(request)?.id !== fixtureAdmin.id) return fixtureError(response, 403, "42501");
    const { p_user_id, p_discount_percent } = await readJson(request);
    if (p_user_id !== customerProfile.id) return fixtureError(response, 404, "P0002");
    if (!Number.isFinite(p_discount_percent) || p_discount_percent < 0 || p_discount_percent > 100) {
      return fixtureError(response, 400, "22023");
    }
    return sendJson(response, null);
  }

  if (url.pathname === "/rest/v1/orders") {
    if (url.searchParams.get("select")?.startsWith("order_number,created_at,status,total,")) {
      const status = url.searchParams.get("status");
      const since = url.searchParams.get("created_at")?.replace(/^gte\./, "");
      const rows = [order, testCheckoutOrder].filter((row) =>
        (!status || status === `eq.${row.status}`) && (!since || row.created_at >= since)
      );
      return sendJson(response, rows);
    }
    const exactId = url.searchParams.get("id")?.replace("eq.", "");
    const rows = exactId
      ? [order, testCheckoutOrder, shippedOrder, savedPromotionOrder ?? testPromotionOrder].filter((entry) => entry.id === exactId)
      : [order];
    const owner = url.searchParams.get("user_id")?.replace("eq.", "");
    const scoped = owner ? rows.filter((entry) => entry.user_id === owner) : rows;
    sendJson(response, scoped, scoped.length);
    return;
  }

  if (url.pathname === "/rest/v1/wishlist_items" && hasBearerToken(request)) {
    sendJson(response, [{ product_id: products[0].id }]);
    return;
  }

  if (url.pathname === "/rest/v1/loyalty_program_settings") {
    if (request.method === "PATCH" && hasBearerToken(request)) {
      await new Promise((resolve) => { request.once("end", resolve); request.resume(); });
      sendJson(response, [{ singleton: true }]);
    } else {
      sendJson(response, hasBearerToken(request) && !url.searchParams.has("enabled")
        ? [{ singleton: true, enabled: false, tiers: [] }]
        : []);
    }
    return;
  }

  if (url.pathname === "/rest/v1/notifications") {
    if (communityFixture) {
      const user = fixtureUser(request);
      sendJson(response, user?.id === customerProfile.id && restockDelivered ? [restockNotification] : []);
      return;
    }
    sendJson(response, [notification]);
    return;
  }

  if (url.pathname === "/rest/v1/product_media") {
    sendJson(response, []);
    return;
  }

  if (url.pathname === "/rest/v1/order_status_history") {
    sendJson(response, [
      { created_at: order.created_at, id: 1, status: "pending" },
      { created_at: "2026-08-20T10:35:00.000Z", id: 2, status: "processing" },
    ]);
    return;
  }

  if (url.pathname === "/rest/v1/store_promotions") {
    if (request.method === "POST") {
      promoDraft = { ...(await readJson(request)), id: "a1313131-1313-4313-8313-131313131313" };
      sendJson(response, []);
    } else if (request.method === "PATCH" && promoDraft) {
      promoDraft = { ...promoDraft, ...(await readJson(request)) };
      sendJson(response, { id: promoDraft.id });
    } else {
      const all = [promotionBundle, ...(promoDraft ? [promoDraft] : [])];
      const filter = url.searchParams.get("kind");
      sendJson(response, filter ? all.filter(({ kind }) => filter === `eq.${kind}`) : all);
    }
    return;
  }

  if (url.pathname === "/rest/v1/rpc/claim_store_promo_code") {
    const { p_code } = await readJson(request);
    if (hasBearerToken(request) && p_code === "FIXTURE25") fixturePromoClaimed.add(fixtureUser(request)?.id);
    sendJson(response, hasBearerToken(request) && p_code === "FIXTURE25" ? [fixturePromo] : []);
    return;
  }

  if (url.pathname === "/rest/v1/rpc/get_claimed_store_promo_codes") {
    sendJson(response, hasBearerToken(request) && fixturePromoClaimed.has(fixtureUser(request)?.id) ? [fixturePromo] : []);
    return;
  }

  if (
    url.pathname === "/rest/v1/rpc/quote_store_order" ||
    url.pathname === "/rest/v1/rpc/create_order_with_promotions"
  ) {
    const jsonError = (status, code, message) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify({ code, message }));
    };
    if (!hasBearerToken(request)) {
      jsonError(401, "42501", "Authentication is required");
      return;
    }
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const { p_items: lines = [], p_promotion_code: code, p_expected_total: expected } =
      JSON.parse(Buffer.concat(chunks).toString());
    if (code && code !== "FIXTURE25") {
      jsonError(400, "P0001", "Promotion code is unavailable");
      return;
    }
    const prices = new Map(products.map(({ id, price }) => [id, price]));
    const subtotal = lines.reduce((sum, item) => sum + prices.get(item.productId) * item.quantity, 0);
    const saved = fixturePromoClaimed.has(fixtureUser(request)?.id) && process.env.DREAMSHOP_BUNDLES_ENABLED !== "true";
    const paired = process.env.DREAMSHOP_BUNDLES_ENABLED === "true" && promotionBundle.product_ids.every((id) => lines.some((item) => item.productId === id));
    const percent = code || saved ? 25 : fixtureUser(request)?.id === customerProfile.id ? 7 : 5;
    const discountable = new Set(products.filter(({ exclude_from_discounts }) => !exclude_from_discounts).map(({ id }) => id));
    const savings = paired && !code ? 33.5 : lines.reduce((sum, item) => {
      if (!discountable.has(item.productId)) return sum;
      const cents = Math.round(prices.get(item.productId) * 100);
      return sum + (cents - Math.round(cents * (100 - percent) / 100)) * item.quantity;
    }, 0) / 100;
    const kind = !savings ? "none" : code || saved ? "code" : paired ? "bundle" : "personal";
    const total = subtotal - savings;
    if (url.pathname.endsWith("/quote_store_order")) {
      sendJson(response, [{ item_subtotal: subtotal, savings, merchandise_total: total,
        discount_source: kind, discount_label: saved ? fixturePromo.label : code ? "Тестовий промокод" : paired ? promotionBundle.label : "Персональна знижка" }]);
      return;
    }
    if (expected !== total) {
      jsonError(400, "P0001", "Checkout quote changed");
      return;
    }
    if (saved) savedPromotionOrder = { ...testPromotionOrder, subtotal, discount_amount: savings, total };
    sendJson(response, [{ order_id: code || saved ? testPromotionOrder.id : testCheckoutOrder.id,
      order_number: code || saved ? testPromotionOrder.order_number : testCheckoutOrder.order_number, total }]);
    return;
  }

  if (url.pathname === "/rest/v1/rpc/create_order" && request.method === "POST") {
    if (!hasBearerToken(request)) {
      response.writeHead(401, { "content-type": "application/json" });
      response.end(JSON.stringify({ code: "42501" }));
      return;
    }
    sendJson(response, [{
      order_id: testCheckoutOrder.id,
      order_number: testCheckoutOrder.order_number,
      total: testCheckoutOrder.total,
    }]);
    return;
  }

  if (url.pathname === "/rest/v1/rpc/get_admin_dashboard_summary") {
    sendJson(response, [{
      customer_count: 18,
      low_stock_count: 1,
      orders_30d_count: 12,
      out_of_stock_count: 1,
      pending_order_count: 2,
      processing_order_count: 1,
      revenue_30d: 8240,
    }]);
    return;
  }

  if (url.pathname === "/rest/v1/rpc/get_admin_integration_summary") {
    sendJson(response, [{
      failed_count: 0,
      oldest_pending_at: null,
      pending_count: 2,
      processed_24h_count: 4,
      retrying_count: 0,
    }]);
    return;
  }

  if (url.pathname === "/rest/v1/rpc/get_admin_failed_integration_events") {
    sendJson(response, []);
    return;
  }

  if (url.pathname === "/rest/v1/rpc/get_admin_order_summary") {
    sendJson(response, [{ order_count: 1, order_total: order.total }]);
    return;
  }

  if (url.pathname === "/rest/v1/rpc/get_admin_order_status_counts") {
    sendJson(response, [
      { order_count: 0, status: "cancelled" },
      { order_count: 0, status: "delivered" },
      { order_count: 1, status: "processing" },
      { order_count: 0, status: "pending" },
      { order_count: 0, status: "shipped" },
    ]);
    return;
  }

  if (url.pathname === "/rest/v1/store_editorial_entries") {
    const admin = fixtureUser(request)?.id === fixtureAdmin.id;
    const params = url.searchParams;
    const id = params.get("id")?.replace(/^eq\./, "");
    const expected = params.get("updated_at")?.replace(/^eq\./, "");
    const match = editorialRows.find((row) => row.id === id && (!expected || row.updated_at === expected));
    if (request.method !== "GET" && !admin) return fixtureError(response, 403, "42501");
    if (request.method === "POST") {
      const stamp = new Date().toISOString();
      const item = { photo_object_key: null, linked_products: [], ...(await readJson(request)), id: `d4200000-0000-4000-8000-${String(++editorialSequence).padStart(12, "0")}`, created_at: stamp, updated_at: stamp };
      editorialRows.push(item);
      sendJson(response, item);
    } else if (request.method === "PATCH") {
      if (!match) return sendJson(response, null);
      Object.assign(match, await readJson(request), { updated_at: new Date().toISOString() });
      sendJson(response, match);
    } else if (request.method === "DELETE") {
      if (!match) return sendJson(response, null);
      editorialRows.splice(editorialRows.indexOf(match), 1);
      sendJson(response, match);
    } else {
      const offset = Number(params.get("offset")) || 0;
      const limit = Number(params.get("limit")) || 1000;
      const rows = editorialRows.filter((row) => (admin || row.published) &&
        (params.get("published") !== "eq.true" || row.published) && (!id || id === row.id)).reverse();
      sendJson(response, rows.slice(offset, offset + limit));
    }
    return;
  }

  if (url.pathname === "/auth/telegram/complete" && request.method === "POST") {
    response.writeHead(200, { "content-type": "text/html" });
    response.end("<p>Malformed upstream response</p>");
    return;
  }

  if (url.pathname === "/auth/v1/user" && fixtureUser(request)) {
    sendJson(response, fixtureUser(request));
    return;
  }

  if (url.pathname.startsWith("/auth/v1/")) {
    response.writeHead(401, { "content-type": "application/json" });
    response.end(JSON.stringify({ error: "not_authenticated" }));
    return;
  }

  sendJson(response, []);
});

let nextProcess;
let stopping = false;
const appEnvironment = {
  ...process.env,
  NEXT_PUBLIC_API_URL: `http://${host}:${mockPort}`,
  NEXT_PUBLIC_E2E_MOCK: "1",
  NEXT_PUBLIC_SITE_URL: "https://dream-odessa.shop",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "playwright-public-key",
  NEXT_PUBLIC_SUPABASE_URL: `http://${host}:${mockPort}`,
  NEXT_PUBLIC_TELEGRAM_BOT_USERNAME: "DreamShopAuthBot",
  STOREFRONT_MAINTENANCE: "false",
};

function stop(exitCode = 0) {
  if (stopping) return;
  stopping = true;

  if (nextProcess && nextProcess.exitCode === null) {
    nextProcess.kill("SIGTERM");
  }

  mockSupabase.close(() => process.exit(exitCode));
  setTimeout(() => process.exit(exitCode), 5_000).unref();
}

function startProductionServer() {
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  nextProcess = spawn(npm, ["run", "start", "--", "--hostname", host, "--port", String(webPort)], {
    env: appEnvironment,
    stdio: "inherit",
  });
  nextProcess.once("exit", (code) => stop(code ?? 1));
}

function buildThenStart() {
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  nextProcess = spawn(npm, ["run", "build"], {
    env: appEnvironment,
    stdio: "inherit",
  });
  nextProcess.once("exit", (code) => {
    if (stopping) return;
    if (code !== 0) {
      stop(code ?? 1);
      return;
    }
    startProductionServer();
  });
}

mockSupabase.once("error", (error) => {
  console.error("Unable to start the local Playwright Supabase mock.", error);
  process.exit(1);
});

mockSupabase.listen(mockPort, host, () => {
  buildThenStart();
});

process.once("SIGINT", () => stop());
process.once("SIGTERM", () => stop());
