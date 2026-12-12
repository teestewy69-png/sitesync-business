// n8n handoff layer: signed outbound events, silent-skip when unset,
// HMAC verify for inbound triggers. Mocked fetch only; no network.
import { register } from "node:module";
register("./fixtures/ts-resolver.mjs", import.meta.url);

const assert = (await import("node:assert/strict")).default;
const { default: test } = await import("node:test");
const { readFileSync } = await import("node:fs");
const path = (await import("node:path")).default;
const { fileURLToPath } = await import("node:url");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { emitFactoryEvent, signBody, verifySignature, n8nConfigured } = await import(
  "../lib/n8n/handoffs.ts"
);

test("unset N8N_WEBHOOK_URL silently skips, never throws", async () => {
  const result = await emitFactoryEvent("lead.created", { leadId: "l1" }, { env: {} });
  assert.deepEqual(result, { status: "skipped", reason: "not_configured" });
  assert.equal(n8nConfigured({}), false);
  assert.equal(n8nConfigured({ N8N_WEBHOOK_URL: "https://n8n.example/hook" }), true);
});

test("outbound event is signed, shaped, and idempotent by key", async () => {
  let seen;
  const fetchFn = async (url, init) => {
    seen = { url, init };
    return { ok: true, status: 200 };
  };
  const result = await emitFactoryEvent(
    "audit.requested",
    { leadId: "lead_1", email: "a@example.com", url: "https://example.com" },
    {
      idempotencyKey: "lead_1",
      env: { N8N_WEBHOOK_URL: "https://n8n.example/hook", N8N_WEBHOOK_SECRET: "s3cret" },
      fetchFn,
    }
  );
  assert.deepEqual(result, { status: "sent", httpStatus: 200 });
  assert.equal(seen.url, "https://n8n.example/hook");
  assert.equal(seen.init.headers["x-sitesinc-event"], "audit.requested");
  assert.equal(seen.init.headers["x-sitesinc-event-id"], "audit.requested:lead_1");
  const payload = JSON.parse(seen.init.body);
  assert.equal(payload.id, "audit.requested:lead_1");
  assert.equal(payload.source, "sitesinc-factory");
  assert.equal(payload.data.leadId, "lead_1");
  assert.equal(
    seen.init.headers["x-sitesinc-signature"],
    signBody("s3cret", seen.init.body)
  );
});

test("n8n down or erroring never throws into the caller", async () => {
  const down = await emitFactoryEvent(
    "giveaway.entry",
    { leadId: "l2" },
    {
      env: { N8N_WEBHOOK_URL: "https://n8n.example/hook" },
      fetchFn: async () => {
        throw new Error("ECONNREFUSED");
      },
    }
  );
  assert.equal(down.status, "failed");
  const errored = await emitFactoryEvent(
    "giveaway.entry",
    { leadId: "l2" },
    {
      env: { N8N_WEBHOOK_URL: "https://n8n.example/hook" },
      fetchFn: async () => ({ ok: false, status: 502 }),
    }
  );
  assert.equal(errored.status, "failed");
});

test("inbound signature verify: good passes, bad/missing/empty-secret fail", () => {
  const body = JSON.stringify({ action: "advance-research" });
  const sig = signBody("s3cret", body);
  assert.equal(verifySignature("s3cret", body, sig), true);
  assert.equal(verifySignature("s3cret", body, "sha256=deadbeef"), false);
  assert.equal(verifySignature("s3cret", body, null), false);
  assert.equal(verifySignature("", body, sig), false);
  assert.equal(verifySignature("other", body, sig), false);
});

test("inbound endpoint fails closed and allowlists actions", () => {
  const route = readFileSync(path.join(ROOT, "app/api/factory/n8n/route.ts"), "utf8");
  assert.match(route, /N8N_WEBHOOK_SECRET/);
  assert.match(route, /status: 503/);
  assert.match(route, /verifySignature/);
  for (const op of [
    "advance-research",
    "draft-page",
    "capture-client-baseline",
    "recapture-client-baseline",
    "verify-indexing",
  ]) {
    assert.ok(route.includes(`"${op}"`), `allowlist has ${op}`);
  }
  for (const op of ["publish-pages", "approve-page", "rollback", "domainiq-approve-purchase"]) {
    assert.ok(!route.includes(`"${op}"`), `allowlist excludes ${op}`);
  }
});

test("env example carries n8n + writer key names, no values", () => {
  const env = readFileSync(path.join(ROOT, ".env.local.example"), "utf8");
  for (const name of [
    "N8N_WEBHOOK_URL",
    "N8N_WEBHOOK_SECRET",
    "OPENROUTER_API_KEY",
    "CITY_LAUNCH_LLM_API_KEY",
    "CITY_LAUNCH_LLM_MODEL",
    "LLM_BASE_URL",
    "LLM_MODEL",
  ]) {
    assert.ok(env.includes(name), `env example names ${name}`);
  }
});
