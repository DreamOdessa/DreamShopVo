import { processBusinessApplicationNotifications } from "./business-notifications";
import { handleOptions, HttpError, json } from "./http";
import {
  deleteMedia,
  getMediaKey,
  serveMedia,
  uploadMedia,
} from "./media";
import { processOrderOutbox } from "./orders";
import {
  completeTelegramRegistration,
  getTelegramBotInfo,
  handleTelegramWebhook,
  signInWithTelegramPhone,
} from "./telegram";
import {
  getNovaPoshtaWarehouses,
  searchNovaPoshtaCities,
} from "./nova-poshta";
import { requireAdmin } from "./supabase-auth";
import type { WorkerEnv } from "./types";

export type { WorkerEnv } from "./types";

async function handleRequest(request: Request, env: WorkerEnv) {
  if (request.method === "OPTIONS") {
    return handleOptions(request, env);
  }

  const { pathname } = new URL(request.url);

  if (pathname === "/health" && request.method === "GET") {
    return json(request, env, { status: "ok" });
  }

  if (pathname === "/admin/health" && request.method === "GET") {
    await requireAdmin(request, env);

    return json(request, env, {
      status: "ok",
      services: {
        media: Boolean(env.PRODUCT_MEDIA),
        novaPoshta: Boolean(env.NOVA_POSHTA_API_KEY),
        supabase: Boolean(
          env.SUPABASE_URL &&
            env.SUPABASE_PUBLISHABLE_KEY &&
            env.SUPABASE_SECRET_KEY,
        ),
        telegram: Boolean(
          env.TELEGRAM_BOT_TOKEN &&
            env.TELEGRAM_WEBHOOK_SECRET &&
            env.SITE_URL,
        ),
        telegramOrders: Boolean(
          env.TELEGRAM_BOT_TOKEN &&
            /^-?\d+$/.test(env.TELEGRAM_ORDER_CHAT_ID?.trim() ?? ""),
        ),
      },
    });
  }

  if (pathname === "/admin/media" && request.method === "POST") {
    return uploadMedia(request, env);
  }

  if (
    pathname.startsWith("/media/") &&
    (request.method === "GET" || request.method === "HEAD")
  ) {
    return serveMedia(request, env, getMediaKey(pathname, "/media/"));
  }

  if (pathname.startsWith("/admin/media/") && request.method === "DELETE") {
    return deleteMedia(request, env, getMediaKey(pathname, "/admin/media/"));
  }

  if (pathname === "/telegram/webhook" && request.method === "POST") {
    return handleTelegramWebhook(request, env);
  }

  if (pathname === "/telegram/info" && request.method === "GET") {
    return getTelegramBotInfo(request, env);
  }

  if (
    pathname === "/auth/telegram/complete" &&
    request.method === "POST"
  ) {
    return completeTelegramRegistration(request, env);
  }

  if (pathname === "/auth/phone/login" && request.method === "POST") {
    return signInWithTelegramPhone(request, env);
  }

  if (
    pathname === "/delivery/nova-poshta/cities" &&
    request.method === "GET"
  ) {
    return searchNovaPoshtaCities(request, env);
  }

  if (
    pathname === "/delivery/nova-poshta/warehouses" &&
    request.method === "GET"
  ) {
    return getNovaPoshtaWarehouses(request, env);
  }

  if (
    pathname === "/admin/health" ||
    pathname === "/admin/media" ||
    pathname.startsWith("/media/") ||
    pathname.startsWith("/admin/media/") ||
    pathname === "/telegram/webhook" ||
    pathname === "/telegram/info" ||
    pathname === "/auth/telegram/complete" ||
    pathname === "/auth/phone/login" ||
    pathname === "/delivery/nova-poshta/cities" ||
    pathname === "/delivery/nova-poshta/warehouses"
  ) {
    throw new HttpError(405, "method_not_allowed", "Method is not allowed.");
  }

  throw new HttpError(404, "not_found", "Route was not found.");
}

export async function fetchRequest(
  request: Request,
  env: WorkerEnv,
): Promise<Response> {
  try {
    return await handleRequest(request, env);
  } catch (error) {
    if (error instanceof HttpError) {
      return json(
        request,
        env,
        { error: error.code, message: error.message },
        error.status,
      );
    }

    console.error("Unhandled worker error", error);
    return json(
      request,
      env,
      {
        error: "service_unavailable",
        message: "The service is temporarily unavailable.",
      },
      503,
    );
  }
}

export default {
  fetch(request, env): Promise<Response> {
    return fetchRequest(request, env);
  },
  scheduled(_controller, env, context): void {
    context.waitUntil(processOrderOutbox(env));
    context.waitUntil(processBusinessApplicationNotifications(env));
  },
} satisfies ExportedHandler<WorkerEnv>;
