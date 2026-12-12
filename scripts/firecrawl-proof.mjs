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

const target = process.argv[2] || "https://sitesinc.co/";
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
  run("docker", ["build", "-t", image, "infra/firecrawl"]);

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
      const res = await fetch(`${base}/health`);
      if (res.ok) {
        console.log(`[firecrawl-proof] HEALTH OK: ${await res.text()}`);
        healthy = true;
      }
    } catch { /* not up yet */ }
    if (!healthy) await new Promise((r) => setTimeout(r, 2000));
  }
  if (!healthy) throw new Error("Firecrawl Local never became healthy");

  console.log(`[firecrawl-proof] scraping ${target} through Firecrawl Local…`);
  const res = await fetch(`${base}/v2/scrape`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      url: target,
      formats: ["html", "markdown", "links"],
      onlyMainContent: false,
      timeout: 60000,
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
  console.log(`[firecrawl-proof] success=${body?.success} title=${JSON.stringify(meta.title ?? "")} statusCode=${meta.statusCode ?? null}`);
  console.log(`[firecrawl-proof] markdown_words=${words} html_bytes=${html.length} links=${links.length}`);
  if (body?.success !== true || words < 50 || !html) {
    throw new Error("Firecrawl Local returned no real content");
  }
  console.log("[firecrawl-proof] CRAWL OK: real content returned through Firecrawl Local");
} catch (err) {
  console.error(`[firecrawl-proof] FAIL: ${err instanceof Error ? err.message : err}`);
  spawnSync("docker", ["logs", name], { stdio: "inherit" });
  process.exitCode = 1;
} finally {
  cleanup();
}
