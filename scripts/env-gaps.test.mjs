import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Env gaps must be visible by name, never a bare false / silent skip
// (Tony, 2026-12-10). Source-level assertions in the existing test style:
// the integrations module is TypeScript and is not imported here.
test("integrations module names every required env var, values never", () => {
  const src = read("lib/integrations.ts");
  for (const name of [
    "TITAN_SMTP_USER",
    "TITAN_SMTP_PASS",
    "STRIPE_SECRET_KEY",
    "STRIPE_WEBHOOK_SECRET",
    "RETELL_API_KEY",
    "RETELL_AGENT_INBOUND_ID",
    "RETELL_FROM_NUMBER",
    "RETELL_WEBHOOK_SECRET",
    "OPENROUTER_API_KEY",
    "FIRECRAWL_LOCAL_URL",
    "N8N_WEBHOOK_URL",
    "N8N_WEBHOOK_SECRET",
    "GA4_PROPERTY_ID",
    "GOOGLE_SEARCH_CONSOLE_SITE_URL",
  ]) {
    assert.match(src, new RegExp(name), name);
  }
  assert.match(src, /missing/);
  assert.match(src, /notificationFailureFields/);
  assert.match(src, /smtp_not_configured/);
});

test("health surfaces integrations + missing names", () => {
  const health = read("app/api/health/route.ts");
  assert.match(health, /integrationStatus\(\)/);
  assert.match(health, /missingIntegrations\(\)/);
});

test("lead/audit/giveaway/retell record notification failure retrievably", () => {
  for (const path of [
    "lib/subscribe-mail.ts",
    "lib/audit-mail.ts",
    "lib/giveaway.ts",
    "app/api/retell/webhook/route.ts",
  ]) {
    assert.match(read(path), /notificationFailureFields\(/, path);
  }
  const store = read("lib/store.ts");
  assert.match(store, /notificationError\?: string/);
  assert.match(store, /notificationFailedAt\?: string/);
  assert.match(read("app/app/inbox/page.tsx"), /notificationError/);
});

test("retell and stripe webhooks fail closed naming the missing env", () => {
  assert.match(read("app/api/retell/webhook/route.ts"), /missing: \["RETELL_API_KEY"\]/);
  assert.match(
    read("app/api/stripe/webhook/route.ts"),
    /missing: \["STRIPE_WEBHOOK_SECRET"\]/
  );
});

test("production env checklist exists with sources and verification", () => {
  const doc = read("docs/production-env-checklist.md");
  for (const needle of [
    "TITAN_SMTP_PASS",
    "STRIPE_WEBHOOK_SECRET",
    "RETELL_AGENT_INBOUND_ID",
    "OPENROUTER_API_KEY",
    "nvidia/nemotron-3-ultra-550b-a55b:free",
    "FIRECRAWL_LOCAL_URL",
    "N8N_WEBHOOK_SECRET",
    "GA4_PROPERTY_ID",
    "/api/health",
    "missingIntegrations",
  ]) {
    assert.ok(doc.includes(needle), needle);
  }
});
