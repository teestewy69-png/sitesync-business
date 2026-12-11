/**
 * n8n handoff layer (Tony, 2026-12-10): n8n is the trigger/orchestration
 * layer only. Factory logic stays in this repo; n8n receives signed events
 * and can call back into an allowlisted trigger endpoint
 * (app/api/factory/n8n/route.ts) to start factory jobs.
 *
 * Outbound: emitFactoryEvent() POSTs a signed JSON event to
 * N8N_WEBHOOK_URL. It is non-blocking for callers (fire-and-forget with a
 * short timeout), never throws, and silently skips when the URL is unset,
 * so the site and factory run exactly as before until n8n is configured
 * in staging. Payloads carry IDs and only the email an event needs for
 * routing — never form bodies, goals, or other free text.
 *
 * Signing: HMAC-SHA256 over the exact request body with
 * N8N_WEBHOOK_SECRET, sent as `x-sitesinc-signature: sha256=<hex>`.
 * The same secret verifies inbound triggers. Unset secret = unsigned
 * outbound (n8n side should still check the event name) and inbound
 * fails closed.
 */
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export type FactoryEventName =
  | "lead.created"
  | "audit.requested"
  | "giveaway.entry"
  | "article.ready_for_review"
  | "crawl.completed";

export type FactoryEventPayload = {
  /** Stable per logical event when the caller passes an idempotency key. */
  id: string;
  event: FactoryEventName;
  occurredAt: string;
  source: "sitesinc-factory";
  data: Record<string, string | number | boolean | null>;
};

export type EmitResult =
  | { status: "skipped"; reason: "not_configured" }
  | { status: "sent"; httpStatus: number }
  | { status: "failed"; error: string };

const DEFAULT_TIMEOUT_MS = 2_500;

export function signBody(secret: string, body: string): string {
  return `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
}

export function verifySignature(
  secret: string,
  body: string,
  signature: string | null | undefined
): boolean {
  if (!secret || !signature) return false;
  const expected = Buffer.from(signBody(secret, body));
  const given = Buffer.from(signature.trim());
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function n8nConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean((env.N8N_WEBHOOK_URL || "").trim());
}

/**
 * Fire one event at n8n. Callers use `void emitFactoryEvent(...)` so a slow
 * or down n8n never holds a visitor response; the short timeout bounds the
 * background work. `idempotencyKey` makes retries/duplicates dedupeable on
 * the n8n side (same key -> same event id).
 */
export async function emitFactoryEvent(
  event: FactoryEventName,
  data: FactoryEventPayload["data"],
  opts?: { idempotencyKey?: string; env?: NodeJS.ProcessEnv; fetchFn?: typeof fetch }
): Promise<EmitResult> {
  const env = opts?.env ?? process.env;
  const url = (env.N8N_WEBHOOK_URL || "").trim();
  if (!url) return { status: "skipped", reason: "not_configured" };

  const payload: FactoryEventPayload = {
    id: opts?.idempotencyKey ? `${event}:${opts.idempotencyKey}` : randomUUID(),
    event,
    occurredAt: new Date().toISOString(),
    source: "sitesinc-factory",
    data,
  };
  const body = JSON.stringify(payload);
  const secret = (env.N8N_WEBHOOK_SECRET || "").trim();
  const timeoutMs = Number(env.N8N_WEBHOOK_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS;
  const fetchFn = opts?.fetchFn ?? fetch;

  try {
    const res = await fetchFn(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-sitesinc-event": event,
        "x-sitesinc-event-id": payload.id,
        ...(secret ? { "x-sitesinc-signature": signBody(secret, body) } : {}),
      },
      body,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return { status: "failed", error: `n8n webhook HTTP ${res.status}` };
    return { status: "sent", httpStatus: res.status };
  } catch (err) {
    // A down n8n must never break intake, the factory, or a visitor.
    console.error(
      "n8n handoff failed:",
      event,
      err instanceof Error ? `${err.name}: ${err.message}` : "unknown"
    );
    return { status: "failed", error: err instanceof Error ? err.message : "unknown" };
  }
}
