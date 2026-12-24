// Email-only SitesInc giveaway contract tests.
// Run with: node --test scripts/giveaway.test.mjs
import { register } from "node:module";
register("./fixtures/ts-resolver.mjs", import.meta.url);

const assert = (await import("node:assert/strict")).default;
const { default: test } = await import("node:test");
const { mkdtempSync, rmSync } = await import("node:fs");
const { tmpdir } = await import("node:os");
const path = (await import("node:path")).default;
const { fileURLToPath } = await import("node:url");

const REPO_CWD = process.cwd();
const TMP = mkdtempSync(path.join(tmpdir(), "giveaway-test-"));
delete process.env.NETLIFY;
delete process.env.NETLIFY_BLOBS_CONTEXT;
delete process.env.TITAN_SMTP_USER;
delete process.env.TITAN_SMTP_PASS;
delete process.env.DEPLOY_PRIME_URL;
delete process.env.URL;
delete process.env.NEXT_PUBLIC_SITE_URL;
process.env.SITESINC_STORE = "local";
process.chdir(TMP);

const giveaway = await import("../lib/giveaway.ts");
const store = await import("../lib/store.ts");
const rounds = await import("../lib/giveaway-round.ts");
const { PUBLIC_PATHS } = await import("../lib/factory/pipeline.ts");
const route = await import("../app/api/giveaway/route.ts");

test.after(() => {
  process.chdir(REPO_CWD);
  rmSync(TMP, { recursive: true, force: true });
});

test("giveaway identity and prize value remain stable", () => {
  assert.equal(giveaway.GIVEAWAY_SOURCE, "giveaway-2026");
  assert.equal(giveaway.GIVEAWAY_NAME, "The SitesInc Website Giveaway");
  assert.ok(giveaway.WEBSITE_BUILD_VALUE_CENTS === undefined || giveaway.WEBSITE_BUILD_VALUE_CENTS === 199_500);
});

test("round calendar advances in two-week Saturday intervals", () => {
  const first = new Date("2026-12-01T12:00:00Z");
  const second = new Date("2026-12-13T12:00:00Z");
  assert.equal(rounds.drawDateText(first), "Saturday, December 12, 2026");
  assert.equal(rounds.drawDateText(second), "Saturday, December 26, 2026");
  assert.match(rounds.entriesCloseText(first), /^Friday, December 11, 2026 at 11:59 p\.m\. Pacific$/);
});

test("routing: /giveaway is a public path", () => {
  assert.ok(PUBLIC_PATHS.includes("/giveaway"));
});

test("parseGiveawayEntry accepts and normalizes email only", () => {
  assert.deepEqual(giveaway.parseGiveawayEntry({ email: "  Jo@Example.COM " }), {
    ok: true,
    entry: { email: "jo@example.com" },
  });
});

test("parseGiveawayEntry rejects missing and malformed email", () => {
  for (const email of [undefined, "", "not-an-email", "jo@", 42]) {
    assert.equal(giveaway.parseGiveawayEntry({ email }).ok, false);
  }
});

test("confirmation email contains the current drawing date and no obsolete prize claims", () => {
  const mail = giveaway.confirmationEmail();
  assert.equal(mail.subject, "You're entered in the SitesInc Website Giveaway");
  assert.match(mail.text, /You're entered in the SitesInc Website Giveaway/);
  assert.match(mail.text, new RegExp(rounds.drawDateText().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(mail.text, /save@sitesinc\.co/);
  assert.doesNotMatch(mail.text, /for just \$200|Any two ebooks|monthly newsletter/i);
});

test("invalid entry returns 400 and stores no lead", async () => {
  const result = await giveaway.handleGiveawayEntry({ email: "invalid" });
  assert.equal(result.status, 400);
  assert.equal(result.body.ok, false);
  assert.equal((await store.listLeads()).filter((l) => l.source === giveaway.GIVEAWAY_SOURCE).length, 0);
});

test("valid entry saves one email-only lead and reports unavailable SMTP honestly", async () => {
  const result = await giveaway.handleGiveawayEntry({ email: "  Jo@Example.com " });
  assert.equal(result.status, 200);
  assert.equal(result.body.ok, true);
  assert.equal(typeof result.body.warning, "string");
  const leads = (await store.listLeads()).filter((l) => l.source === giveaway.GIVEAWAY_SOURCE);
  assert.equal(leads.length, 1);
  assert.equal(leads[0].email, "jo@example.com");
  assert.equal(leads[0].name, "Website giveaway entrant");
  assert.equal(leads[0].details, "Website giveaway entry");
  assert.equal(leads[0].notificationState, "not_configured");
});

test("repeat entry reuses the same lead instead of creating a duplicate", async () => {
  const first = await giveaway.handleGiveawayEntry({ email: "repeat@example.com" });
  const before = (await store.listLeads()).find((l) => l.email === "repeat@example.com");
  const second = await giveaway.handleGiveawayEntry({ email: "REPEAT@example.com" });
  const matches = (await store.listLeads()).filter(
    (l) => l.email === "repeat@example.com" && l.source === giveaway.GIVEAWAY_SOURCE
  );
  assert.equal(first.body.ok, true);
  assert.equal(second.body.ok, true);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].id, before.id);
});

test("different email addresses create separate entries", async () => {
  await giveaway.handleGiveawayEntry({ email: "one@example.com" });
  await giveaway.handleGiveawayEntry({ email: "two@example.com" });
  const matches = (await store.listLeads()).filter((l) => l.source === giveaway.GIVEAWAY_SOURCE);
  assert.ok(matches.some((l) => l.email === "one@example.com"));
  assert.ok(matches.some((l) => l.email === "two@example.com"));
});

function fakeRequest(body, ip = "203.0.113.10") {
  return {
    headers: new Headers({ "content-type": "application/json", "x-forwarded-for": ip }),
    nextUrl: { origin: "https://sitesinc.co" },
    json: async () => body,
    formData: async () => new FormData(),
  };
}

test("route silently drops honeypot submissions", async () => {
  const res = await route.POST(fakeRequest(
    { email: "bot@example.com", company_website: "https://spam.example" },
    "203.0.113.21"
  ));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal((await store.listLeads()).some((l) => l.email === "bot@example.com"), false);
});

test("route accepts email-only entry and deduplicates repeat submissions", async () => {
  const req = () => fakeRequest({ email: "route@example.com" }, "203.0.113.22");
  const first = await route.POST(req());
  const second = await route.POST(req());
  assert.equal(first.status, 200);
  assert.equal((await first.json()).ok, true);
  assert.equal(second.status, 200);
  assert.equal((await second.json()).ok, true);
  assert.equal(
    (await store.listLeads()).filter((l) => l.email === "route@example.com" && l.source === giveaway.GIVEAWAY_SOURCE).length,
    1
  );
});

test("route rejects malformed email with a plain 400 response", async () => {
  const res = await route.POST(fakeRequest({ email: "bad-email" }, "203.0.113.23"));
  assert.equal(res.status, 400);
  const payload = await res.json();
  assert.equal(payload.ok, false);
  assert.match(payload.error, /valid email/i);
});
