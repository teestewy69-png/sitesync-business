import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("giveaway UI is retired while normal email capture and free audit remain sitewide", () => {
  const layout = read("app/layout.tsx");
  assert.doesNotMatch(layout, /GiveawaySignupTab|SitesincTicker/);
  assert.match(layout, /<SitewideEmailCapture \/>/);
  assert.equal((layout.match(/<AuditTab \/>/g) || []).length, 1);
  assert.match(read("app/api/subscribe/route.ts"), /sitewide_email_capture/);
  assert.match(read("app/api/free-website-audit/request/route.ts"), /FREE_AUDIT_SOURCE/);
  assert.ok(!read("lib/factory/pipeline.ts").includes('"/giveaway"'), "retired giveaway URL must not be in the public path list");
  assert.match(read("app/giveaway/page.tsx"), /redirect\("\/packages"\)/);
  assert.match(read("app/api/giveaway/route.ts"), /status: 410/);
});

test("homepage build request saves through existing intake before checkout", () => {
  const home = read("app/page.tsx");
  assert.match(home, /<BuildRequestTab \/>/);
  const tab = read("components/BuildRequestTab.tsx");
  assert.match(tab, /Request a Website Build/);
  assert.match(tab, /fetch\("\/api\/subscribe"/);
  assert.match(tab, /website_build_request/);
  assert.match(tab, /href="\/checkout"/);
  assert.match(tab, /privacy/);
  assert.match(read("app/api/subscribe/route.ts"), /website_build_request/);
});

test("Stripe staging never falls back to live links; production requires explicit approval", () => {
  const links = read("lib/payment-links.ts");
  assert.match(links, /if \(isStagingEnv\(\)\)/);
  assert.match(links, /parsed\.pathname\.startsWith\("\/test_"\)/);
  assert.match(links, /SITESINC_LIVE_PAYMENTS_APPROVED !== "true"/);
  const options = read("components/PaymentOptions.tsx");
  assert.match(options, /\.filter\(\(link\) => Boolean\(link.url\)\)/);
  assert.match(options, /No live payment links are shown/);
});
