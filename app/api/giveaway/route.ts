import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The giveaway entry endpoint is retired. Historical lead records are preserved. */
export async function POST() {
  return NextResponse.json(
    { ok: false, error: "Giveaway entries are no longer being accepted." },
    { status: 410 }
  );
}
