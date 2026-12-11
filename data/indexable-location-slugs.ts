import { LOCATION_SLUGS } from "@/data/location-slugs";

/**
 * All 500 city pages are index,follow and listed in sitemap.xml.
 *
 * Tony decided 2026-12-10: "The 500 city campaign stays with a 500 city
 * launch visible to G and indexed." That overrides the earlier 20-city
 * SoCal keep-list, under which the other 480 pages were noindex,follow
 * and omitted from the sitemap. The keep-list file remains the single
 * gate: isIndexableLocation(), locationRobots(), and the sitemap all
 * read it, so narrowing the launch again is a one-file change here.
 *
 * Index-eligible is not indexed: whether Google indexes each page is
 * Google's call and is only provable in Search Console.
 */
export const INDEXABLE_LOCATION_SLUGS: readonly string[] = LOCATION_SLUGS;

export type IndexableLocationSlug = string;
