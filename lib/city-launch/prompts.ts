/**
 * City Launch writing prompts - TypeScript port of ScaleQuan Content Studio's batch writer
 * (backend/server.py: GenerateBatchInput, fill_placeholders, generate_article, generate_faq;
 * frontend ContentStudio.jsx defaults), extended for animated landing pages:
 *   - same {keyword} / {city} / {state} placeholders, title + prompt templates, competitor gaps,
 *     business/website context, target word count, optional FAQ, 500-row cap;
 *   - structured JSON output (hero, sections, local highlights, FAQ, CTA) instead of one HTML blob;
 *   - real Census facts per city (population, county, distance/direction to nearby cities) so every page
 *     has genuinely local grounding, plus hard rules against invented business claims.
 * ScaleQuan's heuristic (non-AI) fallback is intentionally NOT ported: no key = no draft, never fake copy.
 *
 * Pure + erasable TypeScript so `node --test` can import it.
 */

import { isSitesincBusiness, sitesincMentionMode, sitesincPromptRules, SITESINC_OFFER_CONTEXT } from "./sitesinc-credit";

export const DEFAULT_TITLE_TEMPLATE = "{keyword} in {city}, {state}";
export const DEFAULT_PROMPT_TEMPLATE =
  "Write a helpful, locally-relevant landing page for {keyword} in {city}, {state}. Use a friendly expert tone.";
// Tony's production standard (2026-12-08): every article is a minimum of
// 1,500 words EACH. 1,500 is the floor, never the cap: the default target
// sits above it so a normal draft clears the floor, and validation and
// the publish gate both reject anything under it.
export const DEFAULT_TARGET_WORDS = 1800;
export const MIN_TARGET_WORDS = 1500;
export const MAX_TARGET_WORDS = 3000;

export type CityPageSection = { heading: string; body: string };
export type CityPageFaq = { question: string; answer: string };

/** The structured content of one city landing page (what the LLM writes and the operator edits). */
export type CityPageContent = {
  title: string;
  metaDescription: string;
  h1: string;
  heroSubhead: string;
  intro: string;
  sections: CityPageSection[];
  localHighlights: string[];
  faq: CityPageFaq[];
  ctaHeadline: string;
  ctaText: string;
  /** 2-3 sentences placing the city: county, 2+ nearest cities with direction, distance from the business base. */
  serviceArea?: string;
};

export type CityPromptCity = {
  name: string;
  state: string;
  stateName: string;
  county?: string;
  population?: number;
  /** Census April 2020 estimates base. */
  pop2020?: number;
  /** Population rank among the state's Census places (1 = largest). */
  stateRank?: number;
  keyword?: string;
  notes?: string;
};

export type CityPromptNearby = { name: string; state: string; distanceMiles: number; direction: string; population?: number };

export type CityPromptBusiness = {
  businessName: string;
  niche: string;
  phone?: string;
  baseCity?: string;
  baseState?: string;
  primaryGoal?: string;
  notes?: string;
  /** Owner first-hand intake answers as one line (years, jobs, towns, difference, story, license). */
  ownerFacts?: string;
};

export type CityPromptSettings = {
  keyword: string;
  titleTemplate: string;
  promptTemplate: string;
  competitorGaps: string;
  websiteContent: string;
  targetWordCount: number;
  includeFaq: boolean;
  /** Operator-verified local notes (with sources), e.g. from a utility water-quality report. Optional. */
  localFacts?: string;
  /** Quiet Sitesinc credit on client pages (default on). Off = no name-drop in the prompt. */
  sitesincMention?: boolean;
};

/** ScaleQuan fill_placeholders. */
export function fillPlaceholders(tpl: string, city: string, state: string, keyword: string): string {
  return String(tpl || "")
    .split("{city}")
    .join(city)
    .split("{state}")
    .join(state)
    .split("{keyword}")
    .join(keyword);
}

export function capitalizeFirst(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

export function clampTargetWords(n: unknown): number {
  const v = Math.round(Number(n) || DEFAULT_TARGET_WORDS);
  return Math.max(MIN_TARGET_WORDS, Math.min(MAX_TARGET_WORDS, v));
}

export function pageTitleFor(settings: CityPromptSettings, city: CityPromptCity): string {
  const keyword = city.keyword || settings.keyword;
  return capitalizeFirst(
    fillPlaceholders(settings.titleTemplate || DEFAULT_TITLE_TEMPLATE, city.name, city.state, keyword).trim()
  ).slice(0, 120);
}

export function systemPrompt(settings: CityPromptSettings, city: CityPromptCity): string {
  const kw = city.keyword || settings.keyword;
  const wc = clampTargetWords(settings.targetWordCount);
  return [
    "You are an expert local-SEO content writer. Return ONLY JSON (no prose, no code fences) with this shape:",
    '{"metaDescription": string (120-155 chars), "h1": string, "heroSubhead": string (1 sentence),',
    ' "serviceArea": string (2-3 sentences: name the county, at least two of the nearest cities with their direction, and the distance from the business base if given),',
    ' "intro": string (2-3 sentences), "sections": [{"heading": string, "body": string}] (5-7 items),',
    ' "localHighlights": [string] (3-5 short, city-specific points), ' +
      (settings.includeFaq ? '"faq": [{"question": string, "answer": string}] (4-5 items), ' : '"faq": [], ') +
      '"ctaHeadline": string, "ctaText": string (1-2 sentences)}',
    `Write about ${wc} words in total, never fewer than ${MIN_TARGET_WORDS} words and never more than ${MAX_TARGET_WORDS} words: this is a full in-depth article, not a summary. Section bodies carry the length (3-4 substantial paragraphs each, separated by blank lines), localized to ${city.name}, ${city.state}, targeting the keyword '${kw}'.`,
    "Address the competitor gaps provided and reflect the business/website context.",
    "Plain text inside every string: no HTML, no markdown headings. Separate paragraphs inside a section body with a blank line; a list item may start with '- '.",
    "",
    "UNIQUENESS RULES (pages for many cities are generated; each must stand on its own):",
    `- Ground the page in ${city.name} specifically with the LOCAL FACTS block (population and its change since 2020, county, where it sits relative to the listed nearby cities, distance from the business base) and the VERIFIED LOCAL NOTES if any.`,
    "- Pick section headings and an angle that fit THIS city. Do not use a generic skeleton like 'Why choose us' / 'Our services' / 'Contact us'.",
    "- Never write a page that would still make sense after swapping the city name for another city.",
    `- Name the county and at least two of the listed nearest cities (with their real direction) in the body, e.g. in a service-area section, and use the distance from the business base when given.`,
    "- LOCAL FACTS ONLY: do not state climate or weather, water hardness or quality, soil or geology, natural hazards, housing age or housing mix, population growth or its pace, rankings ('third-largest', 'fastest-growing'), reputation ('known for...') or local regulations, permits or utilities as facts about this place unless they appear in LOCAL FACTS or VERIFIED LOCAL NOTES. Describe growth only with the Census change given (e.g. 'grew about 2% since 2020'); a few percent is not 'rapid'. General service advice that is true anywhere is fine, but do not tie it to this city as a local fact.",
    "- Do not invent neighborhoods, landmarks, statistics or ordinances.",
    "",
    "HONESTY RULES (about the business):",
    "- Only state business facts given in BUSINESS / WEBSITE CONTEXT. Do not invent license numbers, years in business, prices, discounts, guarantees, warranties, response times, awards, reviews, testimonials, staff names, or a physical office in this city.",
    "- FAQ or copy about licensing, insurance, pricing, guarantees, availability (24/7, same-day) or experience: unless the context states it, do not assert it; tell the reader to ask or call to confirm.",
    "- Describe the service area honestly: the business serves this city from its base location unless the context says otherwise.",
    "- Follow the VOICE block in the user message exactly: the business's location is its base city, nothing else.",
    settings.sitesincMention === false
      ? ""
      : "Follow the SITESINC block in the user message: client pages get one or two quiet Sitesinc credits; a Sitesinc-as-business page does not add a 'built by' line.",
  ]
    .filter(Boolean)
    .join("\n");
}

function ordinal(n: number): string {
  const v = n % 100;
  const suffix = v >= 11 && v <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th";
  return `${n}${suffix}`;
}

function fmtChange(now: number, base: number): string {
  const pct = Math.round(((now - base) / base) * 1000) / 10;
  if (Math.abs(pct) < 1) return `roughly flat (${pct >= 0 ? "+" : ""}${pct}%)`;
  return `${pct > 0 ? "+" : ""}${pct}% (${pct > 0 ? "growing" : "declining"})`;
}

export function voiceBlock(city: CityPromptCity, business: CityPromptBusiness, fromBase?: { distanceMiles: number; direction: string } | null): string {
  const base = [business.baseCity, business.baseState].filter(Boolean).join(", ");
  const name = business.businessName || "The business";
  if (!base) {
    return `VOICE: ${name}'s base location is not given. Never say or imply where the business is located; say it serves ${city.name}.`;
  }
  const isBase =
    (business.baseCity || "").trim().toLowerCase() === city.name.trim().toLowerCase() &&
    (!business.baseState || business.baseState.trim().toUpperCase() === city.state.trim().toUpperCase());
  if (isBase) return `VOICE: ${city.name} is ${name}'s home base. You may write as the local business here.`;
  const dist = fromBase && fromBase.distanceMiles > 0.5 ? `${city.name} is about ${Math.round(fromBase.distanceMiles)} miles ${fromBase.direction} of ${business.baseCity}` : "";
  return [
    `VOICE: ${name} is based in ${base}. It SERVES ${city.name} from ${business.baseCity}; it has no office, shop, crew base or address in ${city.name}.`,
    `- Write "serving ${city.name} from our ${business.baseCity} base" style copy.${dist ? ` State distance as a fact about the city: "${dist}".` : ""}`,
    `- Never write "we are located/based in...", "we are just/about N miles...", "our ${city.name} office/team/shop", "your local ${city.name} ...", "here in ${city.name}", "our city/community/area".`,
  ].join("\n");
}

function fmtPop(n?: number): string {
  return n && n > 0 ? n.toLocaleString("en-US") : "unknown";
}

export function userPrompt(
  settings: CityPromptSettings,
  city: CityPromptCity,
  business: CityPromptBusiness,
  nearby: CityPromptNearby[],
  fromBase?: { distanceMiles: number; direction: string } | null
): string {
  const kw = city.keyword || settings.keyword;
  const instructions = fillPlaceholders(settings.promptTemplate || DEFAULT_PROMPT_TEMPLATE, city.name, city.state, kw);
  const gaps = [city.notes, settings.competitorGaps].filter(Boolean).join("\n");
  const base = [business.baseCity, business.baseState].filter(Boolean).join(", ");
  const facts = [
    `City: ${city.name}, ${city.stateName} (${city.state})`,
    city.county ? `County: ${city.county}` : "",
    `Population (U.S. Census Vintage 2024 estimate): ${fmtPop(city.population)}`,
    city.pop2020 && city.population
      ? `Population change since April 2020 (Census estimates base ${fmtPop(city.pop2020)}): ${fmtChange(city.population, city.pop2020)}`
      : "",
    city.stateRank && city.stateRank <= 50 ? `Population rank among ${city.stateName} places (Census 2024): ${ordinal(city.stateRank)} largest` : "",
    base
      ? fromBase && fromBase.distanceMiles > 0.5
        ? `Business base: ${base}; ${city.name} is about ${Math.round(fromBase.distanceMiles)} miles ${fromBase.direction} of it`
        : `Business base: ${base}${fromBase ? ` (this is the base city)` : ""}`
      : "",
    nearby.length
      ? `Nearest other cities: ${nearby
          .map((n) => `${n.name} (${Math.round(n.distanceMiles)} mi ${n.direction})`)
          .join("; ")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
  return [
    `KEYWORD: ${kw}`,
    `CITY: ${city.name}`,
    `STATE: ${city.state}`,
    "",
    "LOCAL FACTS (verified, from U.S. Census data):",
    facts,
    "",
    "VERIFIED LOCAL NOTES (operator-supplied, with sources; the only allowed source for climate/water/soil/housing/regulation facts):",
    (settings.localFacts || "").trim() || "(none provided: do not state such facts)",
    "",
    voiceBlock(city, business, fromBase),
    "",
    "COMPETITOR GAPS TO COVER:",
    gaps || "(none provided)",
    "",
    "BUSINESS / WEBSITE CONTEXT:",
    settings.websiteContent || defaultWebsiteContent(business),
    "",
    sitesincPromptRules(sitesincMentionMode({ enabled: settings.sitesincMention, businessName: business.businessName })),
    "",
    "INSTRUCTIONS:",
    instructions,
  ]
    .filter((line, i, all) => !(line === "" && all[i - 1] === ""))
    .join("\n");
}

export function defaultWebsiteContent(business: CityPromptBusiness): string {
  if (isSitesincBusiness(business.businessName)) {
    return [
      SITESINC_OFFER_CONTEXT,
      business.baseCity ? `Based in ${[business.baseCity, business.baseState].filter(Boolean).join(", ")}.` : "",
      business.phone ? `Phone: ${business.phone}.` : "",
      business.primaryGoal ? `Primary goal of the website: ${business.primaryGoal}.` : "",
      business.ownerFacts ? `Owner-supplied facts (use as written, do not embellish): ${business.ownerFacts}` : "",
      business.notes ? `Notes from intake: ${business.notes}` : "",
    ]
      .filter(Boolean)
      .join(" ");
  }
  return [
    `${business.businessName} - ${business.niche || "local service"} business`,
    business.baseCity ? `Based in ${[business.baseCity, business.baseState].filter(Boolean).join(", ")}.` : "",
    business.phone ? `Phone: ${business.phone}.` : "",
    business.primaryGoal ? `Primary goal of the website: ${business.primaryGoal}.` : "",
    business.ownerFacts ? `Owner-supplied facts (use as written, do not embellish): ${business.ownerFacts}` : "",
    business.notes ? `Notes from intake: ${business.notes}` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/* ------------------------------ parsing ------------------------------ */

export class CityContentError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "CityContentError";
    this.code = code;
  }
}

function str(value: unknown, max = 4000): string {
  return typeof value === "string" ? value.replace(/\r/g, "").trim().slice(0, max) : "";
}

/** Extract the first JSON object from a model reply (ScaleQuan: re.search(r"\{.*\}", content, re.DOTALL)). */
export function extractJsonObject(content: string): unknown {
  const text = String(content || "").replace(/^```(?:json)?/i, "").replace(/```\s*$/, "");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new CityContentError("bad_json", "Model reply contained no JSON object.");
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new CityContentError("bad_json", "Model reply JSON did not parse.");
  }
}

export function countWords(text: string): number {
  return String(text || "")
    .split(/\s+/)
    .filter((w) => /[A-Za-z0-9]/.test(w)).length;
}

export function contentText(content: CityPageContent): string {
  return [
    content.h1,
    content.heroSubhead,
    content.intro,
    ...content.sections.flatMap((s) => [s.heading, s.body]),
    ...content.localHighlights,
    ...content.faq.flatMap((f) => [f.question, f.answer]),
    content.serviceArea || "",
    content.ctaHeadline,
    content.ctaText,
  ].join("\n\n");
}

export function contentWordCount(content: CityPageContent): number {
  return countWords(contentText(content));
}

/** Validate + normalize a model reply into CityPageContent. Throws CityContentError (retryable) on bad output. */
export function parseCityPageReply(
  raw: unknown,
  settings: CityPromptSettings,
  city: CityPromptCity,
  opts: { minWordsRatio?: number } = {}
): CityPageContent {
  const data = (typeof raw === "string" ? extractJsonObject(raw) : raw) as Record<string, unknown>;
  if (!data || typeof data !== "object") throw new CityContentError("bad_json", "Model reply was not an object.");
  const sections = (Array.isArray(data.sections) ? data.sections : [])
    .map((s) => ({ heading: str((s as Record<string, unknown>)?.heading, 160), body: str((s as Record<string, unknown>)?.body, 6000) }))
    .filter((s) => s.heading && s.body)
    .slice(0, 8);
  const faq = (Array.isArray(data.faq) ? data.faq : [])
    .map((f) => ({ question: str((f as Record<string, unknown>)?.question, 300), answer: str((f as Record<string, unknown>)?.answer, 1500) }))
    .filter((f) => f.question && f.answer)
    .slice(0, 6);
  const content: CityPageContent = {
    title: pageTitleFor(settings, city),
    metaDescription: str(data.metaDescription ?? data.meta_description, 320),
    h1: str(data.h1, 160),
    heroSubhead: str(data.heroSubhead, 400),
    intro: str(data.intro, 2000),
    sections,
    localHighlights: (Array.isArray(data.localHighlights) ? data.localHighlights : [])
      .map((h) => str(h, 300))
      .filter(Boolean)
      .slice(0, 6),
    faq: settings.includeFaq ? faq : [],
    ctaHeadline: str(data.ctaHeadline, 160),
    ctaText: str(data.ctaText, 600),
    serviceArea: str(data.serviceArea ?? data.service_area, 900),
  };
  if (!content.h1) content.h1 = content.title;
  if (content.metaDescription.length > 160) content.metaDescription = `${content.metaDescription.slice(0, 157).replace(/\s+\S*$/, "")}...`;
  const problems: string[] = [];
  if (sections.length < 3) problems.push(`only ${sections.length} sections`);
  if (!content.metaDescription) problems.push("no meta description");
  if (!content.intro) problems.push("no intro");
  const words = contentWordCount(content);
  // The 1,500-word floor is absolute (Tony's standard); a higher target
  // never lowers it and opts.minWordsRatio can only raise it.
  const minWords = Math.max(
    MIN_TARGET_WORDS,
    Math.round(clampTargetWords(settings.targetWordCount) * (opts.minWordsRatio ?? 0))
  );
  if (words < minWords) problems.push(`${words} words (< ${minWords})`);
  if (words > MAX_TARGET_WORDS) problems.push(`${words} words (> ${MAX_TARGET_WORDS})`);
  const all = contentText(content);
  if (/\{(city|state|keyword)\}/i.test(all)) problems.push("unfilled placeholder");
  if (!new RegExp(city.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(all)) problems.push("city name never mentioned");
  if (problems.length) throw new CityContentError("weak_output", `Rejected model output: ${problems.join(", ")}.`);
  return content;
}

/* ------------------------- operator editing format ------------------------- */

/** Sections <-> "## Heading\nbody" text for the review editor. */
export function sectionsToText(sections: CityPageSection[]): string {
  return sections.map((s) => `## ${s.heading}\n${s.body}`).join("\n\n");
}

export function textToSections(text: string): CityPageSection[] {
  const out: CityPageSection[] = [];
  let current: CityPageSection | null = null;
  for (const line of String(text || "").replace(/\r/g, "").split("\n")) {
    const m = line.match(/^##\s+(.+)$/);
    if (m) {
      if (current) out.push(current);
      current = { heading: m[1].trim(), body: "" };
    } else if (current) current.body += `${line}\n`;
  }
  if (current) out.push(current);
  return out.map((s) => ({ heading: s.heading, body: s.body.trim() })).filter((s) => s.heading && s.body);
}

export function faqToText(faq: CityPageFaq[]): string {
  return faq.map((f) => `Q: ${f.question}\nA: ${f.answer}`).join("\n\n");
}

export function textToFaq(text: string): CityPageFaq[] {
  const out: CityPageFaq[] = [];
  for (const block of String(text || "").replace(/\r/g, "").split(/\n\s*\n/)) {
    const q = block.match(/^Q:\s*([\s\S]+?)\nA:\s*([\s\S]+)$/m);
    if (q) out.push({ question: q[1].trim(), answer: q[2].trim() });
  }
  return out;
}

export function linesToList(text: string): string[] {
  return String(text || "")
    .split("\n")
    .map((l) => l.replace(/^\s*-\s*/, "").trim())
    .filter(Boolean);
}
