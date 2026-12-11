import type { MetadataRoute } from "next";
import { isPreviewEnv } from "@/lib/factory/preview";
import { PUBLIC_NOINDEX_DISALLOWS } from "@/lib/public-noindex";
import { isStagingEnv } from "@/lib/site-env";

/**
 * Tony's standing rule: answering crawlers only, no learning bots.
 *
 * AI search/user fetchers are allowed so SitesInc stays citable in AI
 * answers. Training/learning crawlers are disallowed entirely — they
 * collect content to train models and do not send answer traffic back.
 * GPTBot/ClaudeBot are training collectors, not answer fetchers
 * (OpenAI's answer bots are OAI-SearchBot/ChatGPT-User, Anthropic's are
 * Claude-SearchBot/Claude-User), and Google-Extended is a training-only
 * token. Internal disallows (PUBLIC_NOINDEX_DISALLOWS) still apply to
 * every allowed bot.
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
        // No learning bots: training crawlers disallowed entirely.
        userAgent: TRAINING_CRAWLERS,
        disallow: "/",
      },
    ],
    sitemap: "https://sitesinc.co/sitemap.xml",
  };
}
