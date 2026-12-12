/**
 * General factory feature: per-article target length. Every drafted article (client or flip mode) is checked
 * against a min/max word window. Tony's settled standard: articles are a minimum of 1,500 words EACH —
 * 1,500 is the floor, never the cap. Default target sits above the floor; the cap is 3,000.
 * Short page types (contact/legal) keep their own shorter windows via explicit targets
 * (see pageLengthTarget in client-checks.ts); lengthTarget preserves an explicit short window.
 */
export type ContentLengthTarget = { min: number; target: number; max: number };

export const MIN_ARTICLE_WORDS = 1500;
export const DEFAULT_ARTICLE_LENGTH: ContentLengthTarget = { min: 1500, target: 1800, max: 3000 };
export const MAX_ARTICLE_WORDS = 3000;

export type ContentLengthCheck = {
  words: number;
  min: number;
  max: number;
  target: number;
  status: "ok" | "too_short" | "too_long";
  message: string;
};

export function countWords(text: string): number {
  const plain = String(text || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/[#*_>`|\-]+/g, " ")
    .trim();
  return plain ? plain.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length : 0;
}

/**
 * Normalize a requested target: clamp to 1..3,000 and keep min <= target <= max.
 * An explicit short window (contact/legal) is preserved; omitted fields fall
 * back to the article window (1,500 floor / 1,800 target / 3,000 cap).
 */
export function lengthTarget(input: Partial<ContentLengthTarget> = {}): ContentLengthTarget {
  const clamp = (n: unknown, fallback: number) => {
    const v = Math.round(Number(n));
    return Number.isFinite(v) && v > 0 ? Math.min(v, MAX_ARTICLE_WORDS) : fallback;
  };
  const max = clamp(input.max, DEFAULT_ARTICLE_LENGTH.max);
  const target = Math.min(clamp(input.target, DEFAULT_ARTICLE_LENGTH.target), max);
  const min = Math.min(clamp(input.min, Math.min(DEFAULT_ARTICLE_LENGTH.min, target)), target);
  return { min, target, max };
}

/**
 * Article window from brief guidance, normalized to Tony's settled spec even
 * when a stored brief still carries an old sub-floor window: the floor never
 * drops below 1,500, the cap never exceeds 3,000, and the target sits above
 * the floor. A brief that asked for more (a long-form hub) keeps its higher
 * floor, capped at 3,000.
 */
export function articleLengthTarget(
  input: Partial<ContentLengthTarget> = {}
): ContentLengthTarget {
  const requestedMin = Math.round(Number(input.min));
  const min = Number.isFinite(requestedMin) && requestedMin > MIN_ARTICLE_WORDS
    ? Math.min(requestedMin, MAX_ARTICLE_WORDS)
    : MIN_ARTICLE_WORDS;
  const requestedMax = Math.round(Number(input.max));
  const max = Number.isFinite(requestedMax) && requestedMax >= min
    ? Math.min(requestedMax, MAX_ARTICLE_WORDS)
    : MAX_ARTICLE_WORDS;
  const requestedTarget = Math.round(Number(input.target));
  const target = Number.isFinite(requestedTarget) && requestedTarget > min
    ? Math.min(requestedTarget, max)
    : Math.min(Math.max(DEFAULT_ARTICLE_LENGTH.target, min + 300), max);
  return { min, target, max };
}

export function checkContentLength(text: string, target: Partial<ContentLengthTarget> = {}): ContentLengthCheck {
  const t = lengthTarget(target);
  const words = countWords(text);
  const status = words < t.min ? "too_short" : words > t.max ? "too_long" : "ok";
  const message =
    status === "ok"
      ? `${words} words (window ${t.min}-${t.max}).`
      : status === "too_short"
        ? `${words} words: needs at least ${t.min - words} more (min ${t.min}).`
        : `${words} words: cut ${words - t.max} (max ${t.max}).`;
  return { words, ...t, status, message };
}
