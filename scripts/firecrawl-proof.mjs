#!/usr/bin/env node
/**
 * Firecrawl Local proof run (Tony, 2026-12-11: "You can run it from
 * GitHub right now").
 *
 * Builds the pinned firecrawl-local 0.1.1 image from infra/firecrawl,
 * runs it on loopback with an in-job generated token, waits for
 * /health, then scrapes a public page with the same POST /v2/scrape
 * payload the factory client (lib/crawl/firecrawl-local.ts) sends.
 * Exits nonzero unless real content comes back, so a green run is
 * proof the service actually crawled.
 *
 * Usage: node scripts/firecrawl-proof.mjs [url]   (default sitesinc.co)
 * Needs Docker. On GitHub Actions this runs on the runner; locally it
 * runs wherever Docker is available. Ephemeral proof only — production
 * still needs a persistent host and FIRECRAWL_LOCAL_URL pointing at it.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";

// Explicit crawl parameters (Tony, 2026-12-11: give Firecrawl parameters).
// Override: node scripts/firecrawl-proof.mjs url1,url2  or env
// FIRECRAWL_PROOF_URLS / FIRECRAWL_PROOF_FORMATS / FIRECRAWL_PROOF_LIMIT.
const PARAMS = {
  urls: (process.argv[2] || process.env.FIRECRAWL_PROOF_URLS ||
    "https://sitesinc.co/,https://sitesinc.co/packages,https://sitesinc.co/giveaway")
    .split(",").map((s) => s.trim()).filter(Boolean),
  formats: (process.env.FIRECRAWL_PROOF_FORMATS || "markdown,links,html")
    .split(",").map((s) => s.trim()).filter(Boolean),
  onlyMainContent: false,
  timeoutMs: 60000,
  limit: Number(process.env.FIRECRAWL_PROOF_LIMIT || 3),
};
PARAMS.urls = PARAMS.urls.slice(0, PARAMS.limit);
console.log(`[firecrawl-proof] parameters: ${JSON.stringify(PARAMS)}`);
if (process.env.NETLIFY) {
  console.log("[firecrawl-proof] Netlify build: skipping (no Docker there); proof runs on GitHub.");
  process.exit(0);
}
const image = "sitesinc/firecrawl-local:0.1.1";
const name = "sitesinc-firecrawl-proof";
const token = randomBytes(32).toString("hex");
const base = "http://127.0.0.1:3002";

function run(cmd, args) {
  execFileSync(cmd, args, { stdio: "inherit" });
}
function cleanup() {
  spawnSync("docker", ["rm", "-f", name], { stdio: "ignore" });
}

try {
  console.log("[firecrawl-proof] building image (pinned firecrawl-local 0.1.1)…");
  run("docker", ["build", "--network=host", "-t", image, "infra/firecrawl"]);

  cleanup();
  console.log("[firecrawl-proof] starting service on loopback…");
  run("docker", [
    "run", "-d", "--name", name,
    "-e", "FIRECRAWL_CLOUD=off",
    "-p", "127.0.0.1:3002:3002",
    image, "serve", "--host", "0.0.0.0", "--token", token,
  ]);

  let healthy = false;
  for (let i = 0; i < 60 && !healthy; i++) {
    try {
      const res = await fetch(`${base}/health`, {
  headers: { authorization: `Bearer ${token}` },
});
      if (res.ok) {
        console.log(`[firecrawl-proof] HEALTH OK: ${await res.text()}`);
        healthy = true;
      }
    } catch { /* not up yet */ }
    if (!healthy) await new Promise((r) => setTimeout(r, 2000));
  }
  if (!healthy) throw new Error("Firecrawl Local never became healthy");

  let failures = 0;
  for (const target of PARAMS.urls) {
    console.log(`[firecrawl-proof] scraping ${target} formats=${PARAMS.formats.join("+")} onlyMainContent=${PARAMS.onlyMainContent} timeout=${PARAMS.timeoutMs}ms`);
    const res = await fetch(`${base}/v2/scrape`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        url: target,
        formats: PARAMS.formats,
        onlyMainContent: PARAMS.onlyMainContent,
        timeout: PARAMS.timeoutMs,
      }),
      signal: AbortSignal.timeout(90000),
    });
    const body = await res.json().catch(() => null);
    const data = body?.data ?? {};
    const markdown = typeof data.markdown === "string" ? data.markdown : "";
    const html = typeof data.html === "string" ? data.html : "";
    const links = Array.isArray(data.links) ? data.links : [];
    const meta = data.metadata ?? {};
    const words = markdown.split(/\s+/).filter(Boolean).length;
    console.log(`[firecrawl-proof] url=${target} http=${res.status} success=${body?.success} title=${JSON.stringify(meta.title ?? "")} statusCode=${meta.statusCode ?? null}`);
    console.log(`[firecrawl-proof] url=${target} markdown_words=${words} markdown_chars=${markdown.length} html_bytes=${html.length} links=${links.length} error=${JSON.stringify(body?.error ?? meta.error ?? "")}`);
    if (body?.success !== true || words < 50) failures++;
  }
  if (failures) throw new Error(`${failures}/${PARAMS.urls.length} proof scrapes returned no real content`);
  console.log(`[firecrawl-proof] CRAWL OK: ${PARAMS.urls.length} pages returned real content through Firecrawl Local`);
} catch (err) {
  console.error(`[firecrawl-proof] FAIL: ${err instanceof Error ? err.message : err}`);
  spawnSync("docker", ["logs", name], { stdio: "inherit" });
  process.exitCode = 1;
} finally {
  cleanup();
}
