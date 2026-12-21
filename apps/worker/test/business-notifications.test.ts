import { afterEach, describe, expect, it, vi } from "vitest";

import { processBusinessApplicationNotifications } from "../src/business-notifications";
import worker from "../src/index";
import type { WorkerEnv } from "../src/types";

const env = {
  SITE_URL: "https://shop.example.test",
  SUPABASE_URL: "https://project.supabase.co",
  SUPABASE_SECRET_KEY: "fixture-service-key",
  TELEGRAM_BOT_TOKEN: "fixture-telegram-token",
  TELEGRAM_ORDER_CHAT_ID: "-100123456789",
} as WorkerEnv;

const claim = {
  application_id: "10000000-0000-4000-8000-000000000001",
  application_number: 12,
  claim_token: "10000000-0000-4000-8000-000000000002",
  // Unexpected fields must never be forwarded to Telegram.
  contact_phone: "private-fixture-number",
};

afterEach(() => vi.restoreAllMocks());

describe("business application notifications", () => {
  it("runs the business queue separately from orders on the existing schedule", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json([]));
    const jobs: Promise<unknown>[] = [];
    worker.scheduled({} as ScheduledController, env, {
      waitUntil: (job: Promise<unknown>) => { jobs.push(job); },
    } as unknown as ExecutionContext);

    expect(jobs).toHaveLength(2);
    await Promise.all(jobs);
    expect(spy.mock.calls.map(([url]) => String(url).split("/").pop())).toEqual(
      expect.arrayContaining(["claim_business_application_notifications", "claim_integration_events"]),
    );
  });

  it("does not claim events when safe delivery cannot be configured", async () => {
    const spy = vi.spyOn(globalThis, "fetch");
    await expect(processBusinessApplicationNotifications({
      ...env, TELEGRAM_ORDER_CHAT_ID: "",
    })).resolves.toEqual({ sent: 0 });
    await expect(processBusinessApplicationNotifications({
      ...env, SITE_URL: "http://shop.example.test",
    })).resolves.toEqual({ sent: 0 });
    expect(spy).not.toHaveBeenCalled();
  });

  it("delivers only the application reference and admin link and completes the leased event", async () => {
    const spy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json([claim]))
      .mockResolvedValueOnce(Response.json({ ok: true }))
      .mockResolvedValueOnce(Response.json(true));

    await expect(processBusinessApplicationNotifications(env)).resolves.toEqual({ sent: 1 });
    const requests = spy.mock.calls.map(([url, init]) => ({
      url: String(url),
      body: JSON.parse(String(init?.body)),
    }));
    expect(requests).toEqual([
      { url: "https://project.supabase.co/rest/v1/rpc/claim_business_application_notifications", body: { p_limit: 8 } },
      {
        url: "https://api.telegram.org/botfixture-telegram-token/sendMessage",
        body: {
          chat_id: "-100123456789",
          link_preview_options: { is_disabled: true },
          text: `Нова заявка для бізнесу №12\nПереглянути в адмінпанелі: https://shop.example.test/admin/business-applications?application=${claim.application_id}`,
        },
      },
      {
        url: "https://project.supabase.co/rest/v1/rpc/complete_business_application_notification",
        body: { p_application_id: claim.application_id, p_claim_token: claim.claim_token, p_sent: true },
      },
    ]);
  });

  it("persists a failed delivery for retry when Telegram rejects the message", async () => {
    const spy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json([claim]))
      .mockResolvedValueOnce(Response.json({ ok: false }, { status: 429 }))
      .mockResolvedValueOnce(Response.json(true));

    await expect(processBusinessApplicationNotifications(env)).resolves.toEqual({ sent: 0 });
    expect(JSON.parse(String(spy.mock.calls[2][1]?.body))).toEqual({
      p_application_id: claim.application_id,
      p_claim_token: claim.claim_token,
      p_sent: false,
    });
  });

  it("does not report successful finalization if the claim no longer belongs to this run", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json([claim]))
      .mockResolvedValueOnce(Response.json({ ok: true }))
      .mockResolvedValueOnce(Response.json(false));
    await expect(processBusinessApplicationNotifications(env)).rejects.toThrow(
      "Unable to finalize at least one business application notification.",
    );
  });
});
