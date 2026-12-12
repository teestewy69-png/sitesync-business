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

test("widget mounted sitewide in root layout, not duplicated on landing", () => {
  const layout = read("app/layout.tsx");
  assert.match(layout, /<EngagementWidget \/>/);
  assert.match(layout, /<HideOnClientSite>/);
  assert.doesNotMatch(read("app/page.tsx"), /EngagementWidget/);
});

test("widget visible every page, panel click-only, form pages launcher-only", () => {
  const src = read("components/EngagementWidget.tsx");
  assert.match(src, /FORM_PAGE_PREFIXES/);
  for (const p of ["/giveaway", "/contact", "/free-website-audit", "/free-book", "/free-guide", "/start", "/checkout"]) {
    assert.ok(src.includes(`"${p}"`), p);
  }
  assert.match(src, /usePathname/);
  assert.match(src, /page_path: pathname/);
  // No delayed/scroll pop-in and no auto-open: launcher immediate, panel on click.
  assert.doesNotMatch(src, /setTimeout\(show/);
  assert.match(src, /data-analytics-location="sitewide"/);
});

test("hero: build + call; free audit is the one sitewide tab, not a hero CTA", () => {
  const hero = read("components/Hero.tsx");
  assert.doesNotMatch(hero, /free-website-audit/);
  assert.match(hero, /tel:\+19093231575/);
});

test("exactly one free-audit tab per page, homepage duplicates removed", () => {
  const tab = read("components/AuditTab.tsx");
  assert.match(tab, /\/api\/free-website-audit\/request/);
  assert.match(tab, /type="email"/);
  assert.match(tab, /type="tel"/);
  assert.match(tab, /audit_tab_lead/);
  assert.match(tab, /sitesinc:close-capture/);
  assert.match(read("components/EngagementWidget.tsx"), /sitesinc:close-capture/);
  assert.match(tab, /data-analytics-location="audit_tab"/);
  assert.match(tab, /audit_tab_click/);
  assert.match(tab, /page_path: pathname/);
  assert.match(read("app/layout.tsx"), /<AuditTab \/>/);
  const home = read("app/page.tsx");
  assert.doesNotMatch(home, /FreeAuditBanner/);
  assert.doesNotMatch(read("components/Footer.tsx"), /free-website-audit/);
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

test("standalone email capture in root layout, widget capture retained, one audit tab", () => {
  const layout = read("app/layout.tsx");
  assert.match(layout, /<SitewideEmailCapture \/>/);
  assert.equal((layout.match(/<SitewideEmailCapture \/>/g) || []).length, 1);
  assert.equal((layout.match(/<AuditTab \/>/g) || []).length, 1);
  assert.equal((layout.match(/<EngagementWidget \/>/g) || []).length, 1);
  const capture = read("components/SitewideEmailCapture.tsx");
  assert.match(capture, /type="email"/);
  assert.doesNotMatch(capture, /type="tel"/);
  assert.match(capture, /\/api\/subscribe/);
  assert.match(capture, /sitewide_email_capture/);
  assert.match(capture, /trackLead\("sitewide_email_capture"/);
  assert.match(capture, /data-sitewide-email-capture/);
  // Widget keeps its own email+phone capture for visitors who click it.
  const widget = read("components/EngagementWidget.tsx");
  assert.match(widget, /type="email"/);
  assert.match(widget, /type="tel"/);
  // Subscribe accepts the email-only standalone capture source.
  assert.match(read("app/api/subscribe/route.ts"), /sitewide_email_capture/);
});
