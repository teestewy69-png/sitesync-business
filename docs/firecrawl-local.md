# Firecrawl Local — all factory crawling

Tony's rule (2026-12-10): **Firecrawl Local handles all crawling.** No agent
or home-built fetcher takes its place. Every external crawl path in the
factory routes through `factoryCrawlFetch` (`lib/crawl/firecrawl-local.ts`):

- SEO crawler / baseline capture (`lib/factory/seo-crawler.ts`,
  `lib/factory/crawl.ts` incl. robots.txt, sitemap.xml, link probes)
- SEO audit crawl (`lib/siteflow/generators/seo-audit.ts`)
- Free website audit (`lib/site-audit.ts`)
- City-launch research page scrapes (`lib/city-launch/research.ts`;
  Wikipedia JSON API is not crawling and stays a direct API call)
- Internal pre-publish crawler (`scripts/internal-crawler/crawl.mjs`)

Not crawling, deliberately direct: own-site QA/intake probes
(`lib/factory/qa.ts`, conversions), Google/Stripe/LLM APIs.

## How it turns on

Setting the URL enables it. No separate opt-in needed:

```
FIRECRAWL_LOCAL_URL=http://localhost:3002
```

Explicit disable only: `FIRECRAWL_LOCAL_ENABLED=false`.
If the service is down, crawls fall back to the SSRF-guarded fetcher and log
`[firecrawl-local] fallback …` with the reason — fallback is a safety net,
never the plan. `GET /api/health` reports `firecrawl: {configured, reachable}`.

## Plain fact: Netlify cannot host it

Netlify is serverless; Firecrawl Local is a long-running binary. It must run
on Tony's machine or a staging host the factory can reach, and
`FIRECRAWL_LOCAL_URL` points at it. Until it is installed and running there,
crawling uses the logged fallback. Code alone does not make it live.

## Run it — option A: binary on Tony's machine (simplest)

Needs Rust + a C compiler (macOS: `xcode-select --install`;
Debian/Ubuntu: `build-essential`). Chrome/Chromium optional, for JS pages.

```bash
cargo install firecrawl-local --version 0.1.1
FIRECRAWL_CLOUD=off firecrawl-local serve   # http://localhost:3002, loopback only
```

`FIRECRAWL_CLOUD=off` = strictly local, nothing handed to Firecrawl Cloud.

## Run it — option B: Docker

```bash
cd infra/firecrawl
cp env.example .env   # set a long random FIRECRAWL_LOCAL_TOKEN
docker compose -f docker-compose.firecrawl.yml up -d --build
```

Port is published on `127.0.0.1:3002` only. Set the same token as
`FIRECRAWL_API_KEY` in the factory env.

## Verify

```bash
curl -fsS http://localhost:3002/health
curl -fsS -X POST http://localhost:3002/v2/scrape \
  -H 'content-type: application/json' \
  -d '{"url":"https://example.com","formats":["html","markdown","links"],"onlyMainContent":false}'
curl -fsS https://<factory-host>/api/health   # firecrawl.reachable: true
```

Then run one factory crawl and confirm no `[firecrawl-local] fallback`
lines in the log. That is the proof it is actually handling crawling.

Sources: docs.firecrawl.dev/quickstarts/firecrawl-local and
/contributing/self-host, checked 2026-12-10. Pinned crate: 0.1.1.
