import { createClient } from "@supabase/supabase-js";

import type { WorkerEnv } from "./types";

type Claim = {
  application_id: string;
  application_number: number | string;
  claim_token: string;
};

const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const APPLICATION_NUMBER = /^[1-9]\d{0,18}$/;

function getAdminUrl(siteUrl: string) {
  try {
    const site = new URL(siteUrl);
    if (site.protocol !== "https:" || site.username || site.password) return null;
    return new URL("/admin/business-applications", site);
  } catch {
    return null;
  }
}

function formatMessage(baseAdminUrl: URL, claim: Claim) {
  const number = String(claim.application_number);
  if (!APPLICATION_NUMBER.test(number) || !UUID.test(claim.application_id)) {
    throw new Error("Invalid business notification reference.");
  }

  const adminUrl = new URL(baseAdminUrl);
  adminUrl.searchParams.set("application", claim.application_id);
  return `Нова заявка для бізнесу №${number}\nПереглянути в адмінпанелі: ${adminUrl.href}`;
}

export async function processBusinessApplicationNotifications(env: WorkerEnv) {
  const adminUrl = getAdminUrl(env.SITE_URL);
  const chatId = env.TELEGRAM_ORDER_CHAT_ID?.trim();
  if (
    !adminUrl ||
    !env.SUPABASE_URL ||
    !env.SUPABASE_SECRET_KEY ||
    !env.TELEGRAM_BOT_TOKEN ||
    !chatId ||
    !/^-?\d+$/.test(chatId)
  ) {
    return { sent: 0 };
  }

  const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
  });
  const { data, error } = await supabase.rpc("claim_business_application_notifications", {
    p_limit: 8,
  });
  if (error || !Array.isArray(data)) {
    throw new Error("Unable to claim business application notifications.");
  }

  const results = await Promise.allSettled((data as Claim[]).map(async (claim) => {
    let sent = false;
    try {
      const response = await fetch(
        `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            link_preview_options: { is_disabled: true },
            text: formatMessage(adminUrl, claim),
          }),
          signal: AbortSignal.timeout(10_000),
        },
      );
      const body = response.ok ? (await response.json() as { ok?: unknown }) : null;
      sent = body?.ok === true;
    } catch {
      // A failed attempt is recorded in the database. Never log the request URL or response details.
    }

    const result = await supabase.rpc("complete_business_application_notification", {
      p_application_id: claim.application_id,
      p_claim_token: claim.claim_token,
      p_sent: sent,
    });
    if (result.error || result.data !== true) {
      throw new Error("Unable to finalize business application notification.");
    }
    return sent;
  }));

  if (results.some((result) => result.status === "rejected")) {
    throw new Error("Unable to finalize at least one business application notification.");
  }

  return { sent: results.filter((result) => result.status === "fulfilled" && result.value).length };
}
