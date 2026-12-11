/**
 * Firecrawl Local client — the factory's crawling service (Tony, 2026-12-10:
 * "integrate fire crawler local edition for all crawling services we need in
 * the factory").
 *
 * Targets the self-hosted / Firecrawl Local edition, not Firecrawl Cloud:
 * the local service answers the v2 API on http://localhost:3002 by default
 * and needs no API key when its auth is off (docs.firecrawl.dev
 * /quickstarts/firecrawl-local and /contributing/self-host, checked
 * 2026-12-10). Plain fetch, no SDK dependency: POST /v2/scrape and
 * POST /v2/map are simple JSON calls.
 *
 * Safety contract:
 *  - Default path for ALL factory crawling (Tony, 2026-12-10: "firecrawl
 *    local handles all crawling"): enabled whenever FIRECRAWL_LOCAL_URL
 *    (or FIRECRAWL_API_URL) is set, or FIRECRAWL_LOCAL_ENABLED=true.
 *    Explicit disable: FIRECRAWL_LOCAL_ENABLED=false. With neither set
 *    (e.g. Netlify serverless, which cannot host the service) callers use
 *    the SSRF-guarded safeFetchText fallback, logged with the reason.
 *  - Every target URL passes assertSafeUrl before it is sent to the local
 *    service, so private/loopback/reserved targets are refused here first.
 *    Note the local service performs its own fetch and redirects; run it on
 *    a trusted network and do not expose it publicly (its local auth-off
 *    mode is not a public-facing configuration).
 *  - Graceful fallback: any failure (service down, timeout, non-2xx,
 *    success:false, missing HTML) returns a not-ok result and the
 *    factoryCrawlFetch wrapper falls back to safeFetchText, so enabling
 *    this can never make a crawl worse than the safeFetch baseline.
 *  - A short cooldown after a failure keeps a down service from adding its
 *    timeout to every page of a crawl.
 *
 * Status: prepared in code, NOT verified running. Verification happens in
 * staging with the local service up; until then treat this as unproven.
 */
import { assertSafeUrl, safeFetchText, type SafeFetchResult } from "@/lib/siteflow/safe-fetch";

export type FirecrawlLocalConfig = {
  enabled: boolean;
  /** Base URL of the local service, no trailing slash. */
  baseUrl: string;
  /** Optional; local auth-off needs none. Sent only when set. */
  apiKey: string;
  timeoutMs: number;
};

export const FIRECRAWL_LOCAL_DEFAULT_URL = "http://localhost:3002";
const DEFAULT_TIMEOUT_MS = 30_000;
const FAILURE_COOLDOWN_MS = 60_000;

type EnvLike = Record<string, string | undefined>;

export function firecrawlLocalConfig(env: EnvLike = process.env): FirecrawlLocalConfig {
  const flag = (env.FIRECRAWL_LOCAL_ENABLED || "").trim().toLowerCase();
  const urlSet = Boolean((env.FIRECRAWL_LOCAL_URL || env.FIRECRAWL_API_URL || "").trim());
  const enabled = flag === "true" || (urlSet && !["false", "0", "no", "off"].includes(flag));
  const rawBase = (env.FIRECRAWL_LOCAL_URL || env.FIRECRAWL_API_URL || "").trim() || FIRECRAWL_LOCAL_DEFAULT_URL;
  let baseUrl = FIRECRAWL_LOCAL_DEFAULT_URL;
  try {
    const parsed = new URL(rawBase);
    if ((parsed.protocol === "http:" || parsed.protocol === "https:") && !parsed.username && !parsed.password) {
      baseUrl = parsed.toString().replace(/\/+$/, "");
    }
  } catch {
    // A malformed base URL falls back to the local default rather than
    // sending crawl targets somewhere unintended.
  }
  const timeoutRaw = Number(env.FIRECRAWL_LOCAL_TIMEOUT_MS);
  const timeoutMs =
    Number.isFinite(timeoutRaw) && timeoutRaw >= 1_000 ? Math.min(timeoutRaw, 120_000) : DEFAULT_TIMEOUT_MS;
  return { enabled, baseUrl, apiKey: (env.FIRECRAWL_API_KEY || "").trim(), timeoutMs };
}

export type FirecrawlScrapeData = {
  markdown: string;
  html: string;
  links: string[];
  metadata: {
    title: string;
    description: string;
    sourceUrl: string;
    url: string;
    statusCode: number | null;
    error: string;
    contentType: string;
  };
};

type FetchImpl = (input: string, init: RequestInit) => Promise<Response>;

function failure(url: string, started: number, error: string, status = 0): SafeFetchResult {
  return {
    ok: false,
    status,
    body: "",
    ttfbMs: Date.now() - started,
    bytes: 0,
    error,
    finalUrl: url,
    contentType: "",
  };
}

async function postJson(
  config: FirecrawlLocalConfig,
  path: string,
  payload: Record<string, unknown>,
  fetchImpl: FetchImpl,
  timeoutMs: number
): Promise<{ status: number; json: Record<string, unknown> | null; retryAfter: string }> {
  const controller = new AbortController();
  // Client deadline sits above the scrape timeout we ask the service for, so
  // the service's own 408 (page exceeded timeout) wins over our abort.
  const timer = setTimeout(() => controller.abort(), timeoutMs + 5_000);
  try {
    const res = await fetchImpl(`${config.baseUrl}${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(config.apiKey ? { authorization: `Bearer ${config.apiKey}` } : {}),
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return { status: res.status, json, retryAfter: res.headers.get("retry-after") || "" };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Scrape one URL through Firecrawl Local. Returns the SafeFetchResult shape
 * the factory crawlers already consume (body = full HTML, onlyMainContent
 * off so nav/footer links and schema context survive extraction), plus the
 * markdown/links/metadata when the caller wants them. Never throws.
 */
export async function scrapeWithFirecrawlLocal(
  rawUrl: string,
  opts: {
    config?: FirecrawlLocalConfig;
    fetchImpl?: FetchImpl;
    timeoutMs?: number;
    maxBytes?: number;
  } = {}
): Promise<SafeFetchResult & { firecrawl?: FirecrawlScrapeData }> {
  const started = Date.now();
  const config = opts.config ?? firecrawlLocalConfig();
  const fetchImpl = opts.fetchImpl ?? ((input, init) => fetch(input, init));
  const timeoutMs = Math.max(1_000, opts.timeoutMs ?? config.timeoutMs);
  let target: URL;
  try {
    target = assertSafeUrl(rawUrl);
  } catch (err) {
    return failure(String(rawUrl), started, err instanceof Error ? err.message : "Unsafe URL");
  }
  try {
    const { status, json, retryAfter } = await postJson(
      config,
      "/v2/scrape",
      {
        url: target.toString(),
        formats: ["html", "markdown", "links"],
        onlyMainContent: false,
        timeout: timeoutMs,
      },
      fetchImpl,
      timeoutMs
    );
    if (status < 200 || status >= 300 || !json || json.success !== true) {
      const detail = typeof json?.error === "string" ? json.error : `HTTP ${status}`;
      const hint = status === 429 && retryAfter ? ` (retry after ${retryAfter}s)` : "";
      return failure(target.toString(), started, `Firecrawl Local scrape failed: ${detail}${hint}`, status);
    }
    const data = (json.data || {}) as Record<string, unknown>;
    const metadata = (data.metadata || {}) as Record<string, unknown>;
    const html = typeof data.html === "string" ? data.html : "";
    const markdown = typeof data.markdown === "string" ? data.markdown : "";
    const pageStatus = typeof metadata.statusCode === "number" ? metadata.statusCode : null;
    // Plain-text/XML resources (robots.txt, sitemap.xml): Firecrawl may wrap
    // them in HTML; the markdown field carries the raw text. Prefer it so
    // robots/sitemap parsing sees the real bytes.
    const isTextResource = /\.(txt|xml)$/i.test(target.pathname);
    const rawBody = isTextResource && markdown && !markdown.trimStart().startsWith("<") ? markdown : html || (isTextResource ? markdown : "");
    if (!rawBody) {
      return failure(target.toString(), started, "Firecrawl Local returned no HTML", status);
    }
    const maxBytes = opts.maxBytes ?? 3_000_000;
    const body = rawBody.length > maxBytes ? rawBody.slice(0, maxBytes) : rawBody;
    const ok = pageStatus === null || (pageStatus >= 200 && pageStatus < 400);
    return {
      ok,
      status: pageStatus ?? status,
      body,
      ttfbMs: Date.now() - started,
      bytes: Buffer.byteLength(body, "utf8"),
      error: ok ? "" : typeof metadata.error === "string" && metadata.error ? metadata.error : `HTTP ${pageStatus}`,
      finalUrl: typeof metadata.url === "string" && metadata.url ? metadata.url : target.toString(),
      contentType: typeof metadata.contentType === "string" ? metadata.contentType : "text/html",
      firecrawl: {
        markdown: typeof data.markdown === "string" ? data.markdown : "",
        html,
        links: Array.isArray(data.links) ? data.links.filter((l): l is string => typeof l === "string") : [],
        metadata: {
          title: typeof metadata.title === "string" ? metadata.title : "",
          description: typeof metadata.description === "string" ? metadata.description : "",
          sourceUrl: typeof metadata.sourceURL === "string" ? metadata.sourceURL : target.toString(),
          url: typeof metadata.url === "string" ? metadata.url : target.toString(),
          statusCode: pageStatus,
          error: typeof metadata.error === "string" ? metadata.error : "",
          contentType: typeof metadata.contentType === "string" ? metadata.contentType : "",
        },
      },
    };
  } catch (err) {
    const message =
      err instanceof Error && err.name === "AbortError"
        ? `Firecrawl Local timed out after ${timeoutMs}ms`
        : err instanceof Error
          ? err.message
          : "Firecrawl Local request failed";
    return failure(target.toString(), started, message);
  }
}

/** Map a site's URLs through Firecrawl Local (POST /v2/map). Never throws. */
export async function mapWithFirecrawlLocal(
  rawUrl: string,
  opts: { config?: FirecrawlLocalConfig; fetchImpl?: FetchImpl; limit?: number; timeoutMs?: number } = {}
): Promise<{ ok: boolean; links: string[]; error: string }> {
  const config = opts.config ?? firecrawlLocalConfig();
  const fetchImpl = opts.fetchImpl ?? ((input, init) => fetch(input, init));
  const timeoutMs = Math.max(1_000, opts.timeoutMs ?? config.timeoutMs);
  let target: URL;
  try {
    target = assertSafeUrl(rawUrl);
  } catch (err) {
    return { ok: false, links: [], error: err instanceof Error ? err.message : "Unsafe URL" };
  }
  try {
    const { status, json } = await postJson(
      config,
      "/v2/map",
      {
        url: target.toString(),
        sitemap: "include",
        includeSubdomains: false,
        ignoreQueryParameters: true,
        limit: Math.min(Math.max(1, opts.limit ?? 500), 5_000),
        timeout: timeoutMs,
      },
      fetchImpl,
      timeoutMs
    );
    if (status < 200 || status >= 300 || !json || json.success !== true) {
      return {
        ok: false,
        links: [],
        error: typeof json?.error === "string" ? json.error : `Firecrawl Local map failed: HTTP ${status}`,
      };
    }
    const rawLinks = Array.isArray(json.links) ? json.links : [];
    const links = rawLinks
      .map((entry) =>
        typeof entry === "string"
          ? entry
          : entry && typeof entry === "object" && typeof (entry as Record<string, unknown>).url === "string"
            ? ((entry as Record<string, unknown>).url as string)
            : ""
      )
      .filter(Boolean);
    return { ok: true, links, error: "" };
  } catch (err) {
    return { ok: false, links: [], error: err instanceof Error ? err.message : "Firecrawl Local map failed" };
  }
}

let lastFailureAt = 0;

/** Test seam: clear the failure cooldown between unit tests. */
export function resetFirecrawlCooldownForTests(): void {
  lastFailureAt = 0;
}

export type FactoryCrawlFetch = (
  url: string,
  opts?: { timeoutMs?: number; maxBytes?: number }
) => Promise<SafeFetchResult>;

/**
 * The one fetch path for factory crawling services: Firecrawl Local when
 * enabled and healthy, safeFetchText otherwise (disabled, cooling down
 * after a failure, or the scrape came back not-ok). Callers keep their
 * existing SafeFetchResult handling either way.
 */
export function createFactoryCrawlFetch(deps: {
  config?: FirecrawlLocalConfig;
  fetchImpl?: FetchImpl;
  fallback?: FactoryCrawlFetch;
  now?: () => number;
} = {}): FactoryCrawlFetch {
  const fallback: FactoryCrawlFetch = deps.fallback ?? ((url, opts) => safeFetchText(url, opts));
  const now = deps.now ?? Date.now;
  return async (url, opts) => {
    const config = deps.config ?? firecrawlLocalConfig();
    if (!config.enabled || now() - lastFailureAt < FAILURE_COOLDOWN_MS) {
      return fallback(url, opts);
    }
    const scraped = await scrapeWithFirecrawlLocal(url, {
      config,
      fetchImpl: deps.fetchImpl,
      timeoutMs: opts?.timeoutMs,
      maxBytes: opts?.maxBytes,
    });
    if (scraped.ok && scraped.body) return scraped;
    // A real HTTP answer from the target (4xx/5xx with a body) is evidence,
    // not a service failure — keep it. Transport/service failures fall back.
    if (scraped.body && scraped.status >= 400) return scraped;
    lastFailureAt = now();
    console.warn(`[firecrawl-local] fallback to safeFetch for ${url}: ${scraped.error || "service unavailable"}`);
    return fallback(url, opts);
  };
}

/** Configured/reachable probe for factory status surfaces. Never throws. */
export async function firecrawlLocalHealth(
  opts: { config?: FirecrawlLocalConfig; fetchImpl?: FetchImpl; timeoutMs?: number } = {}
): Promise<{ configured: boolean; reachable: boolean }> {
  const config = opts.config ?? firecrawlLocalConfig();
  if (!config.enabled) return { configured: false, reachable: false };
  const fetchImpl = opts.fetchImpl ?? ((input, init) => fetch(input, init));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 1_500);
  try {
    const res = await fetchImpl(`${config.baseUrl}/health`, {
      headers: config.apiKey ? { authorization: `Bearer ${config.apiKey}` } : {},
      signal: controller.signal,
    });
    return { configured: true, reachable: res.status >= 200 && res.status < 300 };
  } catch {
    return { configured: true, reachable: false };
  } finally {
    clearTimeout(timer);
  }
}

/** Shared instance for factory crawling services. */
export const factoryCrawlFetch: FactoryCrawlFetch = createFactoryCrawlFetch();
