# Production env checklist — SitesInc

Names only. Never commit a value. Set values in Netlify:
**Site settings → Environment variables** (production + staging scopes as noted),
then redeploy/restart so functions pick them up.

Verify after setting: `GET https://sitesinc.co/api/health` →
`integrations[]` shows each integration `configured: true` with `missing: []`,
and `missingIntegrations: []`. The health response lists env var **names**
only, never values.

## 1. Email — Titan SMTP (lead/audit/giveaway notifications)

| Env var | Value comes from |
|---|---|
| `TITAN_SMTP_USER` | Full Titan mailbox address (e.g. save@sitesinc.co) |
| `TITAN_SMTP_PASS` | Titan mailbox (or Titan app) password |
| `SITE_NOTIFY_EMAIL` | Where operator notifications go (defaults to the mailbox) |
| `TITAN_SMTP_HOST` | Optional; defaults to smtp.titan.email |

Without these, leads still save and record
`notificationState: "not_configured"` + `notificationError` on the lead —
visible in /app/inbox. Nothing is silently lost.

## 2. Stripe website-build payments (staging first; production approval required)

| Env var | Value comes from |
|---|---|
| `STRIPE_SECRET_KEY` | Stripe Dashboard → Developers → API keys (secret key; test key on staging) |
| `STRIPE_WEBHOOK_SECRET` | Stripe Dashboard → Developers → Webhooks → endpoint `https://sitesinc.co/api/stripe/webhook` → signing secret |
| `DOWNLOAD_SIGNING_SECRET` | Generate: 32+ random chars (download link HMAC) |
| `SITEFLOW_ENABLED` | Only `true` when Tony enables SiteFlow; leave unset otherwise |
| `NEXT_PUBLIC_STRIPE_LINK_START_DEPOSIT` | Staging-only Stripe test-mode Payment Link for the 50% start deposit |
| `NEXT_PUBLIC_STRIPE_LINK_FLAT` | Staging-only Stripe test-mode Payment Link for the $1,995 one-payment option |
| `NEXT_PUBLIC_STRIPE_LINK_LAUNCH_BALANCE` | Staging-only Stripe test-mode Payment Link for the launch balance |
| `NEXT_PUBLIC_STRIPE_LINK_MONITORING` | Staging-only Stripe test-mode Payment Link for optional monitoring |
| `SITESINC_LIVE_PAYMENTS_APPROVED` | Set to `true` only after Tony explicitly approves live production charges; otherwise all live Payment Links stay hidden |

Staging must use Payment Links created in Stripe test mode and set the
`NEXT_PUBLIC_STRIPE_LINK_*` values on the staging site only. The URLs must use
Stripe's `https://buy.stripe.com/test_...` format; any other URL is rejected.
Staging never falls back to baked-in live URLs. Production Payment Links remain hidden
unless `SITESINC_LIVE_PAYMENTS_APPROVED=true` is explicitly set after approval.

The separate SiteFlow webhook remains gated by `SITEFLOW_ENABLED`; it fails
closed with 503 naming `STRIPE_WEBHOOK_SECRET` when unset and 400 on a bad
signature. It never echoes payloads or secrets.

## 3. Retell answering

| Env var | Value comes from |
|---|---|
| `RETELL_API_KEY` | Retell dashboard → API Keys |
| `RETELL_AGENT_INBOUND_ID` | Retell dashboard → the inbound answering agent |
| `RETELL_AGENT_OUTBOUND_1_ID` / `RETELL_AGENT_OUTBOUND_2_ID` | Optional outbound agents |
| `RETELL_FROM_NUMBER` | Retell phone number, E.164 (e.g. +19093231575) |
| `RETELL_WEBHOOK_SECRET` | Retell webhook signing secret; point Retell's webhook URL at `https://sitesinc.co/api/retell/webhook` |

Missing API key → webhook fails closed 503 naming `RETELL_API_KEY`.
Bad signature → 401. Call leads record notification outcome like other leads.

## 4. Writer — OpenRouter / ScaleQuan

| Env var | Value comes from |
|---|---|
| `OPENROUTER_API_KEY` | OpenRouter → Keys. Writer model default: `nvidia/nemotron-3-ultra-550b-a55b:free` |
| `CITY_LAUNCH_LLM_MODEL` | Optional override; default is the Nemotron model above |
| `CITY_LAUNCH_LLM_API_KEY` / `CITY_LAUNCH_LLM_BASE_URL` | Optional custom provider instead of OpenRouter |
| `LLM_BASE_URL` / `LLM_MODEL` | Optional local model (e.g. Ollama); checked first when set |

No key = writer blocked with a clear message. It never fakes copy.

## 5. Firecrawl Local (all factory crawling)

| Env var | Value comes from |
|---|---|
| `FIRECRAWL_LOCAL_URL` | URL of the running Firecrawl Local service (see docs/firecrawl-local.md). Netlify cannot host it — run on Tony's machine / staging host |
| `FIRECRAWL_LOCAL_ENABLED` | Optional; setting the URL enables it, `false` disables explicitly |
| `FIRECRAWL_LOCAL_TIMEOUT_MS` | Optional timeout override |

Verify: `/api/health` → `firecrawl: {configured: true, reachable: true}`.

## 6. n8n handoffs

| Env var | Value comes from |
|---|---|
| `N8N_WEBHOOK_URL` | n8n Webhook node production URL |
| `N8N_WEBHOOK_SECRET` | Generate: shared HMAC secret, set identically in n8n |
| `N8N_WEBHOOK_TIMEOUT_MS` | Optional timeout override |

## 7. Google Analytics + Search Console

| Env var | Value comes from |
|---|---|
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Optional; defaults to G-0XHXXSSB1N (sitesinc.co tagging) |
| `GA4_PROPERTY_ID` | GA4 Admin → Property details (numeric, not the G- id) |
| `GOOGLE_SEARCH_CONSOLE_SITE_URL` | `https://sitesinc.co/` |
| `GOOGLE_SERVICE_ACCOUNT_KEY_FILE` | Path to service-account JSON key — local/staging host only, never commit, never on Netlify. Add its client_email to Search Console users + GA4 Viewer |
| `GOOGLE_SEARCH_CONSOLE_ACCESS_TOKEN` | Optional short-lived manual override instead of the service account |

## 8. Factory access

| Env var | Value comes from |
|---|---|
| `FACTORY_ACCESS_TOKEN` | Generate a production-only token; required to open /app outside loopback dev |

## After setting values

1. Redeploy so functions read the new env.
2. `GET /api/health` — confirm `missingIntegrations` shrinks to `[]`
   (Firecrawl/n8n/GA-data may legitimately stay unconfigured in production
   until their services exist; they will be named, not hidden).
3. Submit one test lead/audit/giveaway entry in staging and confirm the
   lead's `notificationState` is `sent` in /app/inbox.
