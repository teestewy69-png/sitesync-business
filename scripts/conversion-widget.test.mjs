import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Conversion fixes (Tony, 2026-12-10): engagement widget, hero audit CTA,
// audit form feeds generate_lead. Source-level assertions, existing style.
test("engagement widget: guided flow, existing routes, GA events, dismissible", () => {
  const src = read("components/EngagementWidget.tsx");
  assert.match(src, /Need any help\?/);
  assert.match(src, /Looking for anything in particular\?/);
  assert.match(src, /Do you already have a website\?/);
  assert.match(src, /free audit/i);
  assert.match(src, /\/api\/free-website-audit\/request/);
  assert.match(src, /\/api\/subscribe/);
  for (const ev of ["widget_open", "widget_answer", "widget_lead", "widget_dismiss"]) {
    assert.match(src, new RegExp(ev), ev);
  }
  assert.match(src, /trackLead\(/);
  assert.match(src, /sessionStorage/);
  assert.match(src, /aria-label="Close help"/);
  // No guarantee copy.
  assert.doesNotMatch(src, /never breaks|guaranteed|no breakdowns ever/i);
});

test("widget mounted on landing page only", () => {
  assert.match(read("app/page.tsx"), /<EngagementWidget \/>/);
});

test("hero serves both audiences: build + free audit + call", () => {
  const hero = read("components/Hero.tsx");
  assert.match(hero, /Get a free website audit/);
  assert.match(hero, /data-analytics-cta="free_audit"/);
  assert.match(hero, /tel:\+19093231575/);
});

test("audit form fires generate_lead for key-event readiness", () => {
  const form = read("components/AuditCaptureForm.tsx");
  assert.match(form, /trackLead\("free_audit_request"/);
  assert.match(form, /audit_requested/);
});

test("widget captures email AND phone with call/text consent, stored on lead", () => {
  const widget = read("components/EngagementWidget.tsx");
  assert.match(widget, /type="tel"/);
  assert.match(widget, /call or text/i);
  assert.match(widget, /phoneConsent/);
  assert.match(widget, /has_phone/);
  assert.match(read("lib/validate.ts"), /normalizePhone/);
  assert.match(read("lib/store.ts"), /phone\?: string/);
  assert.match(read("app/api/free-website-audit/request/route.ts"), /normalizePhone\(body\?\.phone\)/);
  const subscribe = read("app/api/subscribe/route.ts");
  assert.match(subscribe, /normalizePhone\(body\?\.phone\)/);
  assert.match(subscribe, /phone: phone \|\| undefined/);
});
