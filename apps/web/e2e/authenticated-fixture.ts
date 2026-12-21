import { randomUUID } from "node:crypto";
import type { BrowserContext } from "@playwright/test";

export const fixtureAdmin = {
  app_metadata: { role: "admin" },
  aud: "authenticated",
  created_at: "2026-01-01T00:00:00.000Z",
  email: "admin@fixture.invalid",
  id: "44444444-4444-4444-8444-444444444444",
  role: "authenticated",
  user_metadata: { first_name: "Олена" },
};

function encodeJson(value: unknown) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

export const fixtureBuyer = {
  ...fixtureAdmin,
  app_metadata: { role: "customer" },
  email: "customer@fixture.invalid",
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  user_metadata: { first_name: "Марія" },
};

function fixtureAccessToken(user: typeof fixtureAdmin) {
  const now = Math.floor(Date.now() / 1_000);
  const header = encodeJson({ alg: "HS256", typ: "JWT" });
  const payload = encodeJson({
    aal: "aal1",
    app_metadata: user.app_metadata,
    aud: user.aud,
    email: user.email,
    exp: now + 86_400,
    iat: now,
    role: user.role,
    sub: user.id,
    user_metadata: user.user_metadata,
  });

  return `${header}.${payload}.${Buffer.from("fixture-signature").toString("base64url")}`;
}

async function authenticateFixture(
  context: BrowserContext,
  user: typeof fixtureAdmin,
  baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3012",
) {
  const expiresAt = Math.floor(Date.now() / 1_000) + 86_400;
  const session = {
    access_token: fixtureAccessToken(user),
    expires_at: expiresAt,
    expires_in: 86_400,
    refresh_token: "fixture-refresh-token",
    token_type: "bearer",
    user,
  };

  await context.addCookies([
    {
      name: "sb-127-auth-token",
      url: baseURL,
      value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`,
    },
  ]);
}

export const authenticateAsFixtureAdmin = (context: BrowserContext, baseURL?: string) =>
  authenticateFixture(context, fixtureAdmin, baseURL);
export const authenticateAsFixtureBuyer = (context: BrowserContext, baseURL?: string) =>
  authenticateFixture(context, fixtureBuyer, baseURL);

// A distinct mock buyer per application flow keeps retries and browser projects isolated.
export const authenticateAsNewBusinessFixtureBuyer = (context: BrowserContext, baseURL?: string) => {
  const unique = randomUUID().slice(-12);
  return authenticateFixture(context, {
    ...fixtureBuyer,
    id: `b2000001-0000-4000-8000-${unique}`,
    email: `business-${unique}@fixture.invalid`,
  }, baseURL);
};
