import type { MetadataRoute } from "next";
import { isPreviewEnv } from "@/lib/factory/preview";
import { PUBLIC_NOINDEX_DISALLOWS } from "@/lib/public-noindex";
import { isStagingEnv } from "@/lib/site-env";

/**
 * AI crawlers are explicitly allowed — both search/user fetchers (so
 * SitesInc stays citable in AI answers) and training crawlers.
 *
 * Tony decided 2026-12-10: "Allow training crawlers too." That overrides
 * his 2026-11-25 in-code block on GPTBot, ClaudeBot, CCBot and the rest
 * of TRAINING_CRAWLERS below. GPTBot/ClaudeBot are training collectors,
 * not answer fetchers (OpenAI's answer bots are OAI-SearchBot/ChatGPT-User,
 * Anthropic's are Claude-SearchBot/Claude-User), and Google-Extended is a
 * training-only token — all are allowed here by that decision, while the
 * internal disallows (PUBLIC_NOINDEX_DISALLOWS) still apply to every bot:
 * being crawlable does not require crawling /api/ or /checkout.
 */
const ANSWER_ENGINE_CRAWLERS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "Claude-SearchBot",
  "Claude-User",
];

const TRAINING_CRAWLERS = [
  "GPTBot",
  "Google-Extended",
  "CCBot",
  "anthropic-ai",
  "ClaudeBot",
  "Meta-ExternalAgent",
  "Bytespider",
  "Applebot-Extended",
  "cohere-ai",
  "AI2Bot",
];

export default function robots(): MetadataRoute.Robots {
  if (isPreviewEnv() || isStagingEnv()) {
    return {
      rules: [{ userAgent: "*", disallow: "/" }],
    };
  }
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [...PUBLIC_NOINDEX_DISALLOWS],
      },
      {
        userAgent: ANSWER_ENGINE_CRAWLERS,
        allow: "/",
        disallow: [...PUBLIC_NOINDEX_DISALLOWS],
      },
      {
        // Training crawlers allowed per Tony, 2026-12-10 (overrides the
        // 2026-11-25 block); internal disallows still apply.
        userAgent: TRAINING_CRAWLERS,
        allow: "/",
        disallow: [...PUBLIC_NOINDEX_DISALLOWS],
      },
    ],
    sitemap: "https://sitesinc.co/sitemap.xml",
  };
}
