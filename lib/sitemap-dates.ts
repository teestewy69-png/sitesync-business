/**
 * Stable lastmod dates for the public sitemap.
 * Use the last real content edit for that URL (git date of the source file, or a
 * page-specific `updated` field). Do not stamp every URL with the build time.
 */
import { posts } from "@/data/posts";

export const SITE_FALLBACK_LASTMOD = "2026-10-20";

const LASTMOD: Record<string, string> = {
  "/": "2026-12-10",
  "/services": "2026-10-27",
  "/about": "2026-10-27",
  "/contact": "2026-12-10",
  "/blog": "2026-12-10",
  "/privacy": "2026-10-20",
  "/terms": "2026-10-27",
  "/free-website-audit": "2026-10-27",
  "/free-book": "2026-11-20",
  "/giveaway": "2026-12-10",
  "/styles": "2026-11-06",
  "/compare/hibu-alternative": "2026-10-27",
  "/compare/thryv-alternative": "2026-10-27",
  "/compare/web-com-alternative": "2026-10-27",
  "/disclaimer": "2026-12-10",
  "/cookie-policy": "2026-12-10",
  "/dmca": "2026-10-27",
  "/locations": "2026-12-10",
  "/trades": "2026-11-08",
  "/trades/plumbers": "2026-11-08",
  "/trades/roofers": "2026-11-08",
  "/trades/hvac": "2026-11-08",
  "/trades/electricians": "2026-11-08",
  "/trades/landscapers": "2026-11-08",
  "/trades/auto-repair": "2026-11-08",
  "/website-design": "2026-10-27",
  "/packages": "2026-12-10",
  "/website-redesign": "2026-10-27",
  "/seo-ready-websites": "2026-10-27",
  "/website-monitoring": "2026-10-27",
  "/for-local-service-businesses": "2026-10-27",
  "/inland-empire-small-business-website-design": "2026-12-10",
  "/affordable-small-business-website-1995": "2026-12-10",
  "/rancho-cucamonga-small-business-web-design": "2026-12-10",
  ...Object.fromEntries(posts.map((p) => [`/blog/${p.slug}`, p.updated ?? p.date])),
};

/** Shared template date for the 500 /locations/<city> pages. */
// 2026-12-10: all 500 city pages became index,follow + sitemap-listed (Tony).
export const LOCATION_PAGES_LASTMOD = "2026-12-10";

export function lastmodFor(path: string): string {
  if (LASTMOD[path]) return LASTMOD[path];
  if (path.startsWith("/locations/")) return LOCATION_PAGES_LASTMOD;
  if (path.startsWith("/styles/")) return LASTMOD["/styles"] ?? SITE_FALLBACK_LASTMOD;
  return SITE_FALLBACK_LASTMOD;
}
