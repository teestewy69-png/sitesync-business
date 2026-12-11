import { NextRequest, NextResponse } from "next/server";
import { applyFactoryAction } from "@/lib/factory/actions";
import { factoryErrorResponse } from "@/lib/factory/api-errors";
import { ensureBlobsFromRequest } from "@/lib/persistence";
import { verifySignature } from "@/lib/n8n/handoffs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Inbound n8n trigger: n8n starts factory jobs, nothing more.
 * - HMAC-verified with N8N_WEBHOOK_SECRET over the raw body
 *   (`x-sitesinc-signature: sha256=<hex>`). Fails closed: no secret
 *   configured, no triggers accepted.
 * - Allowlisted actions only, mapped to existing factory ops. Publish,
 *   approve, purchase, and rollback ops are deliberately NOT reachable
 *   from n8n — those stay human-reviewed in the factory UI.
 * Body: { "action": "<allowlisted op>", ...op fields }.
 * See docs/n8n-handoffs.md.
 */
const ALLOWED_ACTIONS = new Set([
  "advance-research",
  "draft-page",
  "capture-client-baseline",
  "recapture-client-baseline",
  "verify-indexing",
]);

export async function POST(req: NextRequest) {
  try {
    const secret = (process.env.N8N_WEBHOOK_SECRET || "").trim();
    if (!secret) {
      return NextResponse.json(
        { ok: false, error: "n8n triggers are not configured." },
        { status: 503 }
      );
    }
    const raw = await req.text();
    if (!verifySignature(secret, raw, req.headers.get("x-sitesinc-signature"))) {
      return NextResponse.json({ ok: false, error: "Bad signature." }, { status: 401 });
    }

    let body: Record<string, string | string[] | undefined>;
    try {
      body = JSON.parse(raw) as Record<string, string | string[] | undefined>;
    } catch {
      return NextResponse.json({ ok: false, error: "Body must be JSON." }, { status: 400 });
    }
    const action = String(body.action || "");
    if (!ALLOWED_ACTIONS.has(action)) {
      return NextResponse.json(
        { ok: false, error: `Action not allowed from n8n: ${action || "(missing)"}` },
        { status: 403 }
      );
    }

    ensureBlobsFromRequest(req);
    const fields = { ...body };
    delete fields.action;
    if (!fields.hostOrigin && !fields.origin) {
      const derived =
        process.env.DEPLOY_PRIME_URL ||
        process.env.URL ||
        process.env.NEXT_PUBLIC_SITE_URL ||
        req.nextUrl?.origin ||
        "";
      if (derived) fields.hostOrigin = derived;
    }
    if (!fields.approvedBy) fields.approvedBy = "n8n";

    const result = await applyFactoryAction(action, fields);
    if (!result.ok) {
      const status = result.status && result.status >= 400 && result.status < 500 ? result.status : 400;
      return NextResponse.json(result, { status });
    }
    // Do not echo the whole workspace back to n8n; IDs and status only.
    const { workspace: _workspace, ...summary } = result;
    return NextResponse.json({ ...summary, action });
  } catch (err) {
    return factoryErrorResponse(err, "n8n trigger failed");
  }
}
