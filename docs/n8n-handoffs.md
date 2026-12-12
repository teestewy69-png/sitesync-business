# n8n handoffs — triggers and smooth handoffs

Tony, 2026-12-10: automation/handoffs are why the site is not live yet.
n8n is the **trigger/orchestration layer only**. Factory logic stays in
this repo. n8n moves work between stations; it does not decide content,
approve pages, publish, or spend.

Status: prepared in code, build-tested on GitHub. **Not verified running**
until an n8n instance + env are set in staging and each flow is fired
there end to end.

## Env (names only — real values in staging/Netlify env, never committed)

- `N8N_WEBHOOK_URL` — n8n webhook that receives factory events.
  Unset = outbound events silently skip; site/factory unchanged.
- `N8N_WEBHOOK_SECRET` — HMAC-SHA256 shared secret, both directions.
  Unset = inbound triggers fail closed (503).
- `N8N_WEBHOOK_TIMEOUT_MS` — outbound timeout, default 2500.

Writer keys live in the same env file section: `OPENROUTER_API_KEY`
(ScaleQuan default writer, openai/gpt-4o-mini), `CITY_LAUNCH_LLM_*`,
local `LLM_BASE_URL`/`LLM_MODEL`. No key = writer blocked, never fake copy.

## Outbound events (factory → n8n)

POST JSON to `N8N_WEBHOOK_URL`, headers `x-sitesinc-event`,
`x-sitesinc-event-id`, `x-sitesinc-signature: sha256=<hmac of raw body>`.
Fire-and-forget from the caller, short timeout, never throws, never holds
a visitor response. Payloads carry IDs and only the email routing needs —
no form bodies or free text.

```json
{ "id": "lead.created:<leadId>", "event": "lead.created",
  "occurredAt": "2026-12-10T00:00:00.000Z", "source": "sitesinc-factory",
  "data": { "leadId": "...", "projectId": "...", "source": "checklist", "email": "..." } }
```

| Event | Fired from | Data |
|---|---|---|
| `lead.created` | `POST /api/subscribe` (new lead only) | leadId, projectId, source, email |
| `audit.requested` | `POST /api/free-website-audit/request` (new only) | leadId, email, url |
| `giveaway.entry` | giveaway entry saved (new only) | leadId, email, source |
| `article.ready_for_review` | factory `draft-page` success | slug, wordCount |
| `crawl.completed` | `captureBaseline()` finish | snapshotId, siteId, origin, pages, brokenLinks |

Idempotency: event `id` is `<event>:<stable id>` (lead/snapshot id, or
slug+wordCount). n8n workflows must dedupe on `id` — retries and double
submits must not double-notify or double-start jobs. n8n should return
2xx fast and do slow work in its own queue; factory does not retry
outbound (a missed event is recoverable from factory state, which is the
source of truth — n8n state is not).

## Inbound triggers (n8n → factory)

`POST /api/factory/n8n`, raw JSON body signed with the same secret in
`x-sitesinc-signature`. Body: `{ "action": "<op>", ...fields }`.
Allowlisted ops only, mapped to existing factory actions:

- `advance-research` — move research forward
- `draft-page` — writer drafts from an approved brief (1,500-word floor)
- `capture-client-baseline` / `recapture-client-baseline` — crawl a client site
- `verify-indexing` — Search Console index check

Everything else is 403. Publish, approve, purchase, and rollback are
deliberately unreachable from n8n — human review in the factory UI owns
those gates. Response is IDs/status only, never the whole workspace.

## Workflow map

1. **Lead → factory → crawler → writer → review → publish queue**
   `lead.created` → n8n notifies operator + waits → trigger
   `advance-research` → `crawl.completed` → trigger `draft-page`
   (writer floor 1,500 words each) → `article.ready_for_review` →
   n8n notifies reviewer → human approves/publishes in factory UI.
2. **Free audit** — `audit.requested` → n8n queues the deep audit,
   operator notification, follow-up timer if no reply in 48h.
3. **Drawing** — `giveaway.entry` → n8n counts entries, Friday reminder
   to prep the entrant list, Saturday draw-day checklist ping.
   Winner selection/notification stays human + consent-gated.
4. **Monitoring alert** — scheduled n8n trigger → `verify-indexing` /
   `recapture-client-baseline` → `crawl.completed` with brokenLinks > 0
   → operator alert. No auto-fix, no auto-publish.

## Rules

- Factory state is truth; n8n is transport + timers + notifications.
- Every workflow dedupes on event `id`; every trigger is safe to re-fire.
- No PII beyond lead email/URL in payloads; no secrets in workflows
  beyond the shared HMAC secret in n8n credentials.
- Test in staging with the real n8n instance before any production env
  is set. Unset env = layer off, factory unaffected.
