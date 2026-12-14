import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("giveaway signup tab is sitewide and reuses the existing email-entry endpoint", () => {
  const layout = read("app/layout.tsx");
  assert.match(layout, /<GiveawaySignupTab \/>/);
  assert.equal((layout.match(/<AuditTab \/>/g) || []).length, 1);
  const tab = read("components/GiveawaySignupTab.tsx");
  assert.match(tab, /Giveaway Signup/);
  assert.match(tab, /type="email"/);
  assert.match(tab, /fetch\("\/api\/giveaway"/);
  assert.match(tab, /sitesinc:close-capture/);
  assert.doesNotMatch(tab, /\/api\/factory\/giveaway\/draw|\/giveaway\/winners/);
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
