import assert from "node:assert/strict";
import test from "node:test";
import { register } from "node:module";

register("./fixtures/ts-resolver.mjs", import.meta.url);

const {
  firecrawlLocalConfig,
  scrapeWithFirecrawlLocal,
  mapWithFirecrawlLocal,
  createFactoryCrawlFetch,
  firecrawlLocalHealth,
  resetFirecrawlCooldownForTests,
} = await import("../lib/crawl/firecrawl-local.ts");

const ENABLED = { enabled: true, baseUrl: "http://localhost:3002", apiKey: "", timeoutMs: 30_000 };

function jsonResponse(status, payload, headers = {}) {
  return {
    status,
    headers: { get: (name) => headers[name.toLowerCase()] ?? null },
    json: async () => payload,
  };
}

test("config: URL set enables by default, explicit disable wins", () => {
  const cfg = firecrawlLocalConfig({});
  assert.equal(cfg.enabled, false);
  // Tony: Firecrawl Local handles all crawling — setting the URL is enough.
  assert.equal(firecrawlLocalConfig({ FIRECRAWL_LOCAL_URL: "http://localhost:3002" }).enabled, true);
  assert.equal(firecrawlLocalConfig({ FIRECRAWL_API_URL: "http://localhost:3002" }).enabled, true);
  assert.equal(
    firecrawlLocalConfig({ FIRECRAWL_LOCAL_URL: "http://localhost:3002", FIRECRAWL_LOCAL_ENABLED: "false" }).enabled,
    false
  );
  assert.equal(cfg.baseUrl, "http://localhost:3002");
  assert.equal(cfg.apiKey, "");
  const on = firecrawlLocalConfig({
    FIRECRAWL_LOCAL_ENABLED: "true",
    FIRECRAWL_LOCAL_URL: "http://127.0.0.1:3002/",
    FIRECRAWL_LOCAL_TIMEOUT_MS: "45000",
  });
  assert.equal(on.enabled, true);
  assert.equal(on.baseUrl, "http://127.0.0.1:3002");
  assert.equal(on.timeoutMs, 45_000);
  // Malformed or credentialed base URLs fall back to the local default.
  assert.equal(firecrawlLocalConfig({ FIRECRAWL_LOCAL_URL: "not a url" }).baseUrl, "http://localhost:3002");
  assert.equal(
    firecrawlLocalConfig({ FIRECRAWL_LOCAL_URL: "http://user:pass@evil.example" }).baseUrl,
    "http://localhost:3002"
  );
});

test("scrape posts v2 shape, no auth header locally, returns SafeFetchResult + data", async () => {
  let seen;
  const fetchImpl = async (input, init) => {
    seen = { input, init };
    return jsonResponse(200, {
      success: true,
      data: {
        html: "<html><title>Acme</title></html>",
        markdown: "# Acme",
        links: ["https://example.com/about"],
        metadata: { title: "Acme", statusCode: 200, url: "https://example.com/", contentType: "text/html" },
      },
    });
  };
  const res = await scrapeWithFirecrawlLocal("https://example.com/", { config: ENABLED, fetchImpl });
  assert.equal(seen.input, "http://localhost:3002/v2/scrape");
  assert.equal(seen.init.headers.authorization, undefined);
  const payload = JSON.parse(seen.init.body);
  assert.deepEqual(payload.formats, ["html", "markdown", "links"]);
  assert.equal(payload.onlyMainContent, false);
  assert.equal(res.ok, true);
  assert.equal(res.status, 200);
  assert.match(res.body, /Acme/);
  assert.equal(res.firecrawl.markdown, "# Acme");
  assert.deepEqual(res.firecrawl.links, ["https://example.com/about"]);
});

test("scrape sends Bearer key only when configured", async () => {
  let seen;
  const fetchImpl = async (input, init) => {
    seen = init;
    return jsonResponse(200, { success: true, data: { html: "<p>x</p>", metadata: { statusCode: 200 } } });
  };
  await scrapeWithFirecrawlLocal("https://example.com/", {
    config: { ...ENABLED, apiKey: "test-key" },
    fetchImpl,
  });
  assert.equal(seen.headers.authorization, "Bearer test-key");
});

test("unsafe target URLs are refused before any request is sent", async () => {
  let called = false;
  const fetchImpl = async () => {
    called = true;
    return jsonResponse(200, { success: true, data: {} });
  };
  for (const url of ["http://localhost/admin", "http://127.0.0.1/", "http://169.254.169.254/latest", "file:///etc/passwd"]) {
    const res = await scrapeWithFirecrawlLocal(url, { config: ENABLED, fetchImpl });
    assert.equal(res.ok, false, url);
  }
  assert.equal(called, false);
});

test("service errors and missing HTML come back not-ok, never throw", async () => {
  const down = async () => {
    throw new Error("connect ECONNREFUSED 127.0.0.1:3002");
  };
  assert.equal((await scrapeWithFirecrawlLocal("https://example.com/", { config: ENABLED, fetchImpl: down })).ok, false);
  const err = async () => jsonResponse(429, { success: false, error: "rate limited" }, { "retry-after": "30" });
  const limited = await scrapeWithFirecrawlLocal("https://example.com/", { config: ENABLED, fetchImpl: err });
  assert.equal(limited.ok, false);
  assert.match(limited.error, /retry after 30s/);
  const noHtml = async () => jsonResponse(200, { success: true, data: { markdown: "x", metadata: { statusCode: 200 } } });
  assert.equal((await scrapeWithFirecrawlLocal("https://example.com/", { config: ENABLED, fetchImpl: noHtml })).ok, false);
  // Target page 404 with a body is evidence, kept as a 404 result.
  const notFound = async () =>
    jsonResponse(200, { success: true, data: { html: "<p>gone</p>", metadata: { statusCode: 404 } } });
  const nf = await scrapeWithFirecrawlLocal("https://example.com/missing", { config: ENABLED, fetchImpl: notFound });
  assert.equal(nf.ok, false);
  assert.equal(nf.status, 404);
  assert.match(nf.body, /gone/);
});

test("map returns link URLs from v2 object shape", async () => {
  const fetchImpl = async (input, init) => {
    assert.equal(input, "http://localhost:3002/v2/map");
    assert.equal(JSON.parse(init.body).sitemap, "include");
    return jsonResponse(200, {
      success: true,
      links: [{ url: "https://example.com/" }, { url: "https://example.com/about" }],
    });
  };
  const res = await mapWithFirecrawlLocal("https://example.com/", { config: ENABLED, fetchImpl });
  assert.equal(res.ok, true);
  assert.deepEqual(res.links, ["https://example.com/", "https://example.com/about"]);
});

test("factoryCrawlFetch: disabled uses fallback; failure falls back and cools down", async () => {
  resetFirecrawlCooldownForTests();
  const fallbackCalls = [];
  const fallback = async (url) => {
    fallbackCalls.push(url);
    return { ok: true, status: 200, body: "fallback", ttfbMs: 1, bytes: 8, error: "", finalUrl: url, contentType: "text/html" };
  };
  const disabled = createFactoryCrawlFetch({ config: { ...ENABLED, enabled: false }, fallback });
  assert.equal((await disabled("https://example.com/")).body, "fallback");

  let serviceCalls = 0;
  const down = async () => {
    serviceCalls++;
    throw new Error("connect ECONNREFUSED");
  };
  let clock = 1_000_000;
  const enabled = createFactoryCrawlFetch({ config: ENABLED, fetchImpl: down, fallback, now: () => clock });
  assert.equal((await enabled("https://example.com/")).body, "fallback");
  assert.equal(serviceCalls, 1);
  // Inside the cooldown the service is not retried per page.
  clock += 10_000;
  assert.equal((await enabled("https://example.com/about")).body, "fallback");
  assert.equal(serviceCalls, 1);
  // After the cooldown it tries again.
  clock += 61_000;
  await enabled("https://example.com/contact");
  assert.equal(serviceCalls, 2);
  resetFirecrawlCooldownForTests();
});

test("text resources return raw markdown, not HTML-wrapped robots.txt", async () => {
  const fetchImpl = async () =>
    jsonResponse(200, {
      success: true,
      data: {
        html: "<html><body><pre>User-agent: *</pre></body></html>",
        markdown: "User-agent: *\nDisallow: /app\n",
        metadata: { statusCode: 200, contentType: "text/plain" },
      },
    });
  const res = await scrapeWithFirecrawlLocal("https://example.com/robots.txt", { config: ENABLED, fetchImpl });
  assert.equal(res.ok, true);
  assert.match(res.body, /^User-agent:/);
});

test("health probe: configured/reachable, never throws", async () => {
  assert.deepEqual(await firecrawlLocalHealth({ config: { ...ENABLED, enabled: false } }), {
    configured: false,
    reachable: false,
  });
  const up = async () => ({ status: 200 });
  assert.deepEqual(await firecrawlLocalHealth({ config: ENABLED, fetchImpl: up }), {
    configured: true,
    reachable: true,
  });
  const down = async () => { throw new Error("ECONNREFUSED"); };
  assert.deepEqual(await firecrawlLocalHealth({ config: ENABLED, fetchImpl: down }), {
    configured: true,
    reachable: false,
  });
});
