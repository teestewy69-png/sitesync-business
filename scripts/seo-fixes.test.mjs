// SEO fixes from the Oct 27 audit: self-referencing hub canonicals, internal links,
// meta lengths, city titles, Service/Offer schema, sitemap lastmod, robots Host, address.
import { register } from "node:module";
register("./fixtures/ts-resolver.mjs", import.meta.url);

const assert = (await import("node:assert/strict")).default;
const { default: test } = await import("node:test");
const { readFileSync } = await import("node:fs");
const path = (await import("node:path")).default;
const { fileURLToPath } = await import("node:url");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const HUB_PATHS = [
  "/website-design",
  "/packages",
  "/website-redesign",
  "/seo-ready-websites",
  "/website-monitoring",
  "/for-local-service-businesses",
];

test("home and terms meta descriptions are ~150-160 characters", async () => {
  const content = JSON.parse(readFileSync(path.join(ROOT, "content.json"), "utf8"));
  const home = content.seo.description;
  assert.ok(home.length >= 130 && home.length <= 165, `home description ${home.length}: ${home}`);
  assert.match(home, /free diagnostic/i);
  assert.match(home, /\$1,995/);
  assert.match(home, /\(909\) 323-1575/);

  const terms = readFileSync(path.join(ROOT, "app/terms/page.tsx"), "utf8");
  const match = terms.match(/description: "([^"]+)"/);
  assert.ok(match, "terms description");
  assert.ok(match[1].length >= 145 && match[1].length <= 165, `terms description ${match[1].length}: ${match[1]}`);
});

test("all 500 city pages are indexable and in the sitemap (Tony 2026-12-10 launch)", async () => {
  const { LOCATION_SLUGS } = await import("../data/location-slugs.ts");
  const {
    INDEXABLE_LOCATION_SLUGS,
    getLocationCities,
    getIndexableLocationCities,
    isIndexableLocation,
    locationRobots,
  } = await import("../lib/locations.ts");
  assert.equal(LOCATION_SLUGS.length, 500);
  assert.equal(INDEXABLE_LOCATION_SLUGS.length, 500);
  assert.equal(new Set(INDEXABLE_LOCATION_SLUGS).size, 500);
  for (const slug of INDEXABLE_LOCATION_SLUGS) {
    assert.ok(LOCATION_SLUGS.includes(slug), slug);
    assert.equal(isIndexableLocation(slug), true, slug);
    assert.deepEqual(locationRobots(slug), { index: true, follow: true });
  }
  const cities = getLocationCities();
  assert.equal(cities.length, 500);
  assert.equal(getIndexableLocationCities().length, 500);

  process.env.SITESINC_STORE = "local";
  const { default: sitemap } = await import("../app/sitemap.ts");
  const urls = (await sitemap()).map((e) => e.url);
  const locationUrls = urls.filter((u) => u.startsWith("https://sitesinc.co/locations/"));
  assert.equal(locationUrls.length, 500);
  assert.ok(urls.includes("https://sitesinc.co/locations"));
  for (const slug of INDEXABLE_LOCATION_SLUGS) {
    assert.ok(urls.includes(`https://sitesinc.co/locations/${slug}`), slug);
  }
  assert.ok(urls.includes("https://sitesinc.co/locations/new-york-ny"));

  const robots = readFileSync(path.join(ROOT, "app/robots.ts"), "utf8");
  assert.doesNotMatch(robots, /\/locations/);
  const cityPage = readFileSync(path.join(ROOT, "app/locations/[slug]/page.tsx"), "utf8");
  assert.match(cityPage, /locationRobots\(slug\)/);
});

test("indexed city titles use Web Design in [City] and stay under 60 chars", async () => {
  const src = readFileSync(path.join(ROOT, "app/locations/[slug]/page.tsx"), "utf8");
  assert.match(src, /locationPageTitle\(city\)/);
  assert.match(src, /locationPageH1\(city\)/);
  const { getIndexableLocationCities, getLocationCities, isIndexableLocation } = await import("../lib/locations.ts");
  const { indexedLocationTitle, noindexLocationTitle, locationPageTitle } = await import("../lib/indexed-location-copy.ts");
  assert.equal(getIndexableLocationCities().length, 500);
  for (const city of getIndexableLocationCities()) {
    const title = indexedLocationTitle(city);
    assert.match(title, /Web Design/);
    assert.ok(title.length <= 60, `${city.slug} indexed title is ${title.length}: ${title}`);
    assert.equal(locationPageTitle(city), title);
  }
  const anaheim = getIndexableLocationCities().find((c) => c.slug === "anaheim-ca");
  assert.equal(indexedLocationTitle(anaheim), "Web Design in Anaheim, CA | $1,995 Small Business Sites");
  assert.equal(getLocationCities().filter((c) => !isIndexableLocation(c.slug)).length, 0);
});

test("factory hub metadata is self-referencing (canonical + og:url)", async () => {
  const { metadataForFactoryPage } = await import("../lib/factory/page-metadata.ts");
  for (const slug of HUB_PATHS.map((p) => p.slice(1))) {
    const meta = metadataForFactoryPage(
      { title: "T", metaDescription: "D", path: `/${slug}`, slug },
      { blockIndexing: false }
    );
    assert.equal(meta.alternates?.canonical, `/${slug}`);
    assert.equal(meta.openGraph?.url, `/${slug}`);
    assert.deepEqual(meta.robots, { index: true, follow: true });
  }
});

test("nav, footer, home, services, and city pages link the six hub URLs", () => {
  const nav = readFileSync(path.join(ROOT, "lib/site-nav.ts"), "utf8");
  const footer = readFileSync(path.join(ROOT, "components/Footer.tsx"), "utf8");
  const home = readFileSync(path.join(ROOT, "app/page.tsx"), "utf8");
  const services = readFileSync(path.join(ROOT, "app/services/page.tsx"), "utf8");
  const city = readFileSync(path.join(ROOT, "app/locations/[slug]/page.tsx"), "utf8");
  const hubLinks = readFileSync(path.join(ROOT, "components/HubLinks.tsx"), "utf8");

  for (const href of HUB_PATHS) {
    assert.match(nav, new RegExp(`href: "${href}"`));
    assert.match(hubLinks, new RegExp(`"${href}"`));
  }
  assert.match(footer, /SITE_HUB_LINKS/);
  assert.match(home, /<HubLinks/);
  assert.match(services, /<HubLinks/);
  assert.match(city, /href="\/website-design"/);
  assert.match(city, /href="\/packages"/);
  assert.match(nav, /href: "\/website-design"/);
  assert.match(nav, /href: "\/packages"/);
});

test("Service/Offer JSON-LD parses; FAQPage only when FAQs are passed", async () => {
  const { buildServiceJsonLd, serializeJsonLd } = await import("../lib/service-jsonld.ts");
  const withFaqs = buildServiceJsonLd({
    name: "Website build",
    description: "Custom Next.js site",
    path: "/services",
    faqs: [{ question: "How much?", answer: "Website builds are $1,995." }],
  });
  const withoutFaqs = buildServiceJsonLd({
    name: "Website build",
    description: "Custom Next.js site",
    path: "/website-design",
  });
  const a = JSON.parse(serializeJsonLd(withFaqs).replace(/\\u003c/g, "<"));
  const b = JSON.parse(serializeJsonLd(withoutFaqs).replace(/\\u003c/g, "<"));
  assert.equal(a["@context"], "https://schema.org");
  assert.ok(a["@graph"].some((n) => n["@type"] === "Service"));
  assert.ok(a["@graph"].some((n) => n["@type"] === "FAQPage"));
  assert.equal(a["@graph"].find((n) => n["@type"] === "Service").offers["@type"], "Offer");
  assert.equal(a["@graph"].find((n) => n["@type"] === "Service").offers.price, "1995");
  assert.ok(!b["@graph"].some((n) => n["@type"] === "FAQPage"));
  assert.match(readFileSync(path.join(ROOT, "app/services/page.tsx"), "utf8"), /<ServiceJsonLd/);
  assert.match(readFileSync(path.join(ROOT, "lib/factory/publish.tsx"), "utf8"), /<ServiceJsonLd/);
});

test("sitemap lastmod is per-page, not one build date on every URL", async () => {
  process.env.SITESINC_STORE = "local";
  const { default: sitemap } = await import("../app/sitemap.ts");
  const { lastmodFor, LOCATION_PAGES_LASTMOD, SITE_FALLBACK_LASTMOD } = await import("../lib/sitemap-dates.ts");
  const entries = await sitemap();
  const dates = new Set(entries.map((e) => {
    const value = e.lastModified;
    return value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
  }));
  assert.ok(dates.size >= 2, `expected mixed lastmod dates, got ${[...dates]}`);
  assert.equal(lastmodFor("/blog/diy-vs-done-for-you-websites"), "2024-08-05");
  assert.equal(lastmodFor("/locations/new-york-ny"), LOCATION_PAGES_LASTMOD);
  assert.equal(lastmodFor("/unknown-future-path"), SITE_FALLBACK_LASTMOD);
  assert.notEqual(lastmodFor("/"), lastmodFor("/blog/diy-vs-done-for-you-websites"));
});

test("robots.txt has no unused Host line", () => {
  const robots = readFileSync(path.join(ROOT, "app/robots.ts"), "utf8");
  assert.doesNotMatch(robots, /\bhost\s*:/);
  assert.match(robots, /sitemap: "https:\/\/sitesinc\.co\/sitemap\.xml"/);
});

test("business address is 1968 South Coast Hwy #3632 everywhere it is stated", () => {
  const content = JSON.parse(readFileSync(path.join(ROOT, "content.json"), "utf8"));
  assert.equal(content.footer.address.street, "1968 South Coast Hwy #3632");
  assert.equal(content.footer.address.city, "Laguna Beach");
  assert.equal(content.footer.address.region, "CA");
  assert.equal(content.footer.address.postalCode, "92651");
  assert.equal(content.footer.phone, "(909) 323-1575");
  assert.equal(content.footer.email, "save@sitesinc.co");
  const schema = readFileSync(path.join(ROOT, "components/OrgJsonLd.tsx"), "utf8")
    + readFileSync(path.join(ROOT, "components/SeoJsonLd.tsx"), "utf8")
    + readFileSync(path.join(ROOT, "components/Footer.tsx"), "utf8");
  assert.match(schema, /footer\.address\.street/);
  const scan = [
    "content.json",
    "app/terms/page.tsx",
    "app/privacy/page.tsx",
    "components/Footer.tsx",
    "components/OrgJsonLd.tsx",
    "components/SeoJsonLd.tsx",
  ].map((f) => readFileSync(path.join(ROOT, f), "utf8")).join("\n");
  assert.doesNotMatch(scan, /1986 South Coast Hwy/);
  assert.match(scan, /1968 South Coast Hwy #3632/);
});

test("keywords appear in titles and copy without changing the $1,995 hook", async () => {
  const content = JSON.parse(readFileSync(path.join(ROOT, "content.json"), "utf8"));
  assert.equal(content.seo.title, "Small Business Website Design, $1,995 Flat | SitesInc");
  assert.notEqual(content.seo.title, "Affordable Website Design, $1,995 Flat | SitesInc");
  assert.equal(content.hero.headline, "Your website should make the phone ring. If it just sits there, it’s a business card.");
  assert.match(content.hero.subheadline, /contractors, plumbers, barbers/);
  assert.match(content.hero.subheadline, /SEO for small business/);
  assert.match(content.hero.offer.title, /\$1,995/);
  const { PAGE_DRAFTS } = await import("../lib/factory/drafts.ts");
  assert.equal(PAGE_DRAFTS["website-design"].title, "Affordable Website Design for Small Business | SitesInc");
  assert.notEqual(PAGE_DRAFTS["website-design"].title, content.seo.title);
  assert.notEqual(PAGE_DRAFTS["website-design"].metaDescription, content.seo.description);
  assert.match(PAGE_DRAFTS["seo-ready-websites"].title, /SEO for Small Business/);
  assert.match(PAGE_DRAFTS["for-local-service-businesses"].title, /Contractors, Plumbers, Barbers/);
  assert.match(PAGE_DRAFTS["website-design"].body, /affordable website design/i);
  assert.match(PAGE_DRAFTS["for-local-service-businesses"].body, /plumbers/);
});

/* ---- 2026-12-10 SEO/AEO fix bundle ---- */

test("twitter cards are per-page, never the inherited homepage card", async () => {
  const layout = readFileSync(path.join(ROOT, "app/layout.tsx"), "utf8");
  assert.doesNotMatch(layout, /seo\.twitter\.title/, "root layout must not set a twitter title every page inherits");
  assert.doesNotMatch(layout, /seo\.og\.title/, "root layout must not set an OG title every page inherits");
  const home = readFileSync(path.join(ROOT, "app/page.tsx"), "utf8");
  assert.match(home, /twitter: \{[^}]*content\.seo\.twitter\.title/s);
  const { metadataForFactoryPage } = await import("../lib/factory/page-metadata.ts");
  const meta = metadataForFactoryPage(
    { title: "T", metaDescription: "D", path: "/packages", slug: "packages" },
    { blockIndexing: false }
  );
  assert.equal(meta.twitter?.title, "T");
  assert.equal(meta.twitter?.description, "D");
  assert.equal(meta.twitter?.card, "summary_large_image");
  for (const rel of [
    "app/contact/page.tsx",
    "app/giveaway/page.tsx",
    "app/free-book/page.tsx",
    "app/trades/[slug]/page.tsx",
    "app/locations/[slug]/page.tsx",
  ]) {
    assert.match(readFileSync(path.join(ROOT, rel), "utf8"), /twitter: \{ card: "summary_large_image"/, rel);
  }
});

test("robots allows answering crawlers only, training/learning bots disallowed (Tony standing rule)", () => {
  const robots = readFileSync(path.join(ROOT, "app/robots.ts"), "utf8");
  const answerBlock = robots.match(/ANSWER_ENGINE_CRAWLERS = \[([\s\S]*?)\];/)[1];
  const trainingBlock = robots.match(/TRAINING_CRAWLERS = \[([\s\S]*?)\];/)[1];
  for (const bot of ["OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Perplexity-User", "Claude-SearchBot", "Claude-User"]) {
    assert.ok(answerBlock.includes(`"${bot}"`), bot);
    assert.ok(!trainingBlock.includes(`"${bot}"`), bot);
  }
  for (const bot of ["GPTBot", "Google-Extended", "CCBot", "anthropic-ai", "ClaudeBot", "Meta-ExternalAgent", "Bytespider", "Applebot-Extended", "cohere-ai", "AI2Bot"]) {
    assert.ok(trainingBlock.includes(`"${bot}"`), bot);
    assert.ok(!answerBlock.includes(`"${bot}"`), bot);
  }
  assert.match(robots, /ANSWER_ENGINE_CRAWLERS,\s*\n\s*allow: "\/"/);
  // No learning bots: training crawlers disallowed entirely, never allowed.
  assert.match(robots, /userAgent: TRAINING_CRAWLERS,\s*\n\s*disallow: "\/",/);
  const trainingRule = robots.match(/userAgent: TRAINING_CRAWLERS,([\s\S]*?)(?=\n      },)/)?.[1] || "";\n  assert.match(trainingRule, /disallow: "\/",/);\n  assert.doesNotMatch(trainingRule, /allow:/);
});

test("packages FAQ is visible and its schema matches; hub FAQ schema matches visible text", async () => {
  const { PAGE_DRAFTS, PAGE_FAQS } = await import("../lib/factory/drafts.ts");
  assert.ok(PAGE_FAQS["packages"]?.length >= 5);
  for (const faq of PAGE_FAQS["packages"]) {
    assert.ok(PAGE_DRAFTS["packages"].body.includes(faq.question), faq.question);
    assert.ok(PAGE_DRAFTS["packages"].body.includes(faq.answer), faq.answer);
  }
  for (const slug of [
    "inland-empire-small-business-website-design",
    "affordable-small-business-website-1995",
    "rancho-cucamonga-small-business-web-design",
  ]) {
    for (const faq of PAGE_FAQS[slug]) {
      assert.ok(PAGE_DRAFTS[slug].body.includes(faq.question), `${slug}: ${faq.question}`);
      assert.ok(PAGE_DRAFTS[slug].body.includes(faq.answer), `${slug}: ${faq.answer}`);
    }
  }
});

test("trade-cost blog articles meet the 1,500-word standard and are listed", async () => {
  const { BLOG_ARTICLES } = await import("../data/blog-articles.ts");
  const { posts } = await import("../data/posts.ts");
  const { PUBLIC_PATHS } = await import("../lib/factory/pipeline.ts");
  assert.equal(BLOG_ARTICLES.length, 3);
  for (const article of BLOG_ARTICLES) {
    const words = article.sections
      .flatMap((s) => [s.heading, ...s.paragraphs])
      .join(" ")
      .split(/\s+/)
      .filter(Boolean).length;
    assert.ok(words >= 1500, `${article.slug}: ${words} words`);
    assert.ok(article.faqs.length >= 5, article.slug);
    assert.ok(posts.some((p) => p.slug === article.slug), article.slug);
    assert.ok(PUBLIC_PATHS.includes(`/blog/${article.slug}`), article.slug);
  }
});

test("stripe CTA event names are standardized; 500-city campaign claim stays (Tony 2026-12-10)", () => {
  const trade = readFileSync(path.join(ROOT, "components/TradeLanding.tsx"), "utf8");
  assert.match(trade, /data-analytics-cta="pay_start_deposit"/);
  assert.match(trade, /data-analytics-cta="pay_monitoring"/);
  assert.doesNotMatch(trade, /stripe_deposit|stripe_monitoring/);
  // 500-city campaign stays (Tony, 2026-12-10): claim kept, launch visible/indexed.
  for (const rel of ["app/disclaimer/page.tsx", "app/cookie-policy/page.tsx"]) {
    assert.match(readFileSync(path.join(ROOT, rel), "utf8"), /500 U\.S\. city/, rel);
  }
  assert.match(readFileSync(path.join(ROOT, "app/contact/page.tsx"), "utf8"), /"@type": "ContactPage"/);
  assert.match(readFileSync(path.join(ROOT, "app/giveaway/page.tsx"), "utf8"), /"@type": "WebPage"/);
  assert.match(readFileSync(path.join(ROOT, "components/OrgJsonLd.tsx"), "utf8"), /contactPoint/);
  assert.match(readFileSync(path.join(ROOT, "components/SeoJsonLd.tsx"), "utf8"), /contactPoint/);
});

test("ScaleQuan writer: 1,500 words is the floor, not the cap (Tony 2026-12-08)", async () => {
  const prompts = await import("../lib/city-launch/prompts.ts");
  const { MAX_PUBLISH_WORDS, MIN_PUBLISH_WORDS } = await import("../lib/city-launch/gate.ts");
  assert.equal(prompts.MIN_TARGET_WORDS, 1500);
  assert.ok(prompts.DEFAULT_TARGET_WORDS > 1500, "default target clears the floor");
  assert.ok(prompts.MAX_TARGET_WORDS > 1500, "1,500 is not the ceiling");
  assert.equal(prompts.clampTargetWords(800), 1500, "old sub-floor targets clamp up");
  assert.equal(MIN_PUBLISH_WORDS, 1500, "publish gate blocks under-floor pages");
  assert.equal(MAX_PUBLISH_WORDS, 3000, "publish gate blocks over-cap pages");
  assert.equal(prompts.MAX_TARGET_WORDS, 3000);
  const settings = {
    keyword: "Plumbing",
    titleTemplate: prompts.DEFAULT_TITLE_TEMPLATE,
    promptTemplate: prompts.DEFAULT_PROMPT_TEMPLATE,
    competitorGaps: "",
    websiteContent: "",
    targetWordCount: prompts.DEFAULT_TARGET_WORDS,
    includeFaq: true,
  };
  const city = { name: "Mesa", state: "AZ", stateName: "Arizona", county: "Maricopa County" };
  assert.match(prompts.systemPrompt(settings, city), /never fewer than 1500 words and never more than 3000 words/);
  const short = {
    metaDescription: "Plumbing help in Mesa, AZ.",
    h1: "Plumbing in Mesa",
    heroSubhead: "Help across Mesa.",
    intro: "Mesa homeowners in Maricopa County.",
    sections: [1, 2, 3].map((i) => ({ heading: `H${i}`, body: "Mesa " + "pipe ".repeat(100) })),
    localHighlights: ["Near Gilbert"],
    faq: [{ question: "Do you serve Mesa?", answer: "Yes." }],
    ctaHeadline: "Call now",
    ctaText: "Book a visit.",
  };
  assert.throws(() => prompts.parseCityPageReply(JSON.stringify(short), settings, city), /words \(< 1500\)/);
  const overCap = { ...short, sections: [1, 2, 3].map((i) => ({ heading: `H${i}`, body: "Mesa " + "pipe ".repeat(1100) })) };
  assert.throws(() => prompts.parseCityPageReply(JSON.stringify(overCap), settings, city), /words \(> 3000\)/);
});

test("giveaway: meta description names free entry + next drawing, date computed per request", () => {
  const page = readFileSync(path.join(ROOT, "app/giveaway/page.tsx"), "utf8");
  assert.match(page, /export function generateMetadata/);
  assert.match(page, /Enter free in the SitesInc Website Giveaway/);
  assert.match(page, /no purchase necessary\. Next drawing: \$\{drawDateText\(\)\}/);
  assert.doesNotMatch(page, /DRAW_DATE_TEXT/);
  const lib = readFileSync(path.join(ROOT, "lib/giveaway.ts"), "utf8");
  assert.doesNotMatch(lib, /export const DRAW_DATE_TEXT = drawDateText\(\)/);
  assert.match(lib, /The drawing is \$\{drawDateText\(\)\}/);
});
