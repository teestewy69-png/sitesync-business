/**
 * Integration configuration status — names only, never values.
 *
 * Tony's rule (2026-12-10): a missing integration must never silent-skip
 * invisibly. This module is the single source of truth for which env vars
 * each integration needs, so /api/health and the admin surface can name
 * exactly what is missing instead of reporting a bare false.
 * See docs/production-env-checklist.md for where each value comes from.
 */

export type IntegrationStatus = {
  /** Stable machine name, e.g. "smtp". */
  name: string;
  /** True when every required env var is set (non-empty). */
  configured: boolean;
  /** Env var NAMES still missing. Empty when configured. Never values. */
  missing: string[];
  /** What stops working while this is unconfigured. */
  requiredFor: string;
};

type IntegrationDef = {
  name: string;
  requiredFor: string;
  /** All of these must be set. */
  all?: string[];
  /** At least one of these must be set; missing reports the whole group. */
  anyOf?: string[];
};

const INTEGRATIONS: IntegrationDef[] = [
  {
    name: "smtp",
    requiredFor: "lead/audit/giveaway notification email (Titan)",
    all: ["TITAN_SMTP_USER", "TITAN_SMTP_PASS"],
  },
  {
    name: "stripe",
    requiredFor: "Stripe checkout secret + webhook verification (SiteFlow)",
    all: ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"],
  },
  {
    name: "retell",
    requiredFor: "Retell answering agent + webhook lead capture",
    all: [
      "RETELL_API_KEY",
      "RETELL_AGENT_INBOUND_ID",
      "RETELL_FROM_NUMBER",
      "RETELL_WEBHOOK_SECRET",
    ],
  },
  {
    name: "openrouter_writer",
    requiredFor: "ScaleQuan/content writer (nvidia/nemotron-3-ultra-550b-a55b:free)",
    anyOf: ["OPENROUTER_API_KEY", "CITY_LAUNCH_LLM_API_KEY", "LLM_BASE_URL"],
  },
  {
    name: "firecrawl",
    requiredFor: "Firecrawl Local crawling (service runs on Tony's host, not Netlify)",
    anyOf: ["FIRECRAWL_LOCAL_URL", "FIRECRAWL_API_URL"],
  },
  {
    name: "n8n",
    requiredFor: "n8n trigger/handoff webhooks",
    all: ["N8N_WEBHOOK_URL", "N8N_WEBHOOK_SECRET"],
  },
  {
    name: "ga4_data",
    requiredFor: "GA4 Data API reporting in the factory (tagging itself needs no env)",
    all: ["GA4_PROPERTY_ID"],
    anyOf: ["GOOGLE_SERVICE_ACCOUNT_KEY_FILE", "GOOGLE_SEARCH_CONSOLE_ACCESS_TOKEN"],
  },
  {
    name: "search_console",
    requiredFor: "Search Console URL inspection / indexing verification",
    all: ["GOOGLE_SEARCH_CONSOLE_SITE_URL"],
    anyOf: ["GOOGLE_SERVICE_ACCOUNT_KEY_FILE", "GOOGLE_SEARCH_CONSOLE_ACCESS_TOKEN"],
  },
];

function isSet(env: NodeJS.ProcessEnv, name: string): boolean {
  return Boolean((env[name] || "").trim());
}

/** Status for every integration. Safe to expose: env names only, no values. */
export function integrationStatus(
  env: NodeJS.ProcessEnv = process.env
): IntegrationStatus[] {
  return INTEGRATIONS.map((def) => {
    const missing: string[] = [];
    for (const name of def.all ?? []) {
      if (!isSet(env, name)) missing.push(name);
    }
    if (def.anyOf && !def.anyOf.some((name) => isSet(env, name))) {
      missing.push(def.anyOf.join(" or "));
    }
    return {
      name: def.name,
      configured: missing.length === 0,
      missing,
      requiredFor: def.requiredFor,
    };
  });
}

/** Names of integrations that are not configured, for a one-line summary. */
export function missingIntegrations(
  env: NodeJS.ProcessEnv = process.env
): string[] {
  return integrationStatus(env)
    .filter((entry) => !entry.configured)
    .map((entry) => entry.name);
}

/**
 * Notification outcome fields recorded on a lead when email cannot send,
 * so the failure is retrievable in the inbox instead of lost.
 */
export function notificationFailureFields(
  sent: boolean,
  mailConfigured: boolean
): {
  notificationState: "sent" | "failed" | "not_configured";
  notificationError?: string;
  notificationFailedAt?: string;
} {
  if (sent) return { notificationState: "sent" };
  return {
    notificationState: mailConfigured ? "failed" : "not_configured",
    notificationError: mailConfigured
      ? "send_failed"
      : "smtp_not_configured: TITAN_SMTP_USER/TITAN_SMTP_PASS not set",
    notificationFailedAt: new Date().toISOString(),
  };
}
