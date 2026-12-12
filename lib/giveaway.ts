import { getNotifyEmail, isMailConfigured, sendMail } from "@/lib/mail";
import { notificationFailureFields } from "@/lib/integrations";
import {
  appendLead,
  findLeadByEmail,
  stableId,
  storeInfo,
  updateLead,
  type Lead,
} from "@/lib/store";
import { isValidEmail, normalizeEmail } from "@/lib/validate";
import { drawDateText } from "@/lib/giveaway-round";
import { emitFactoryEvent } from "@/lib/n8n/handoffs";

/** The SitesInc website giveaway. Entries are email-only. */
export const GIVEAWAY_SOURCE = "giveaway-2026";
export const GIVEAWAY_NAME = "The SitesInc Website Giveaway";

/** Drawing date computed per call — a module-load constant goes stale on a warm server. */
export function confirmationEmail(): { subject: string; text: string } {
  return {
    subject: "You're entered in the SitesInc Website Giveaway",
    text: `You're entered in the SitesInc Website Giveaway.

The drawing is ${drawDateText()}. If selected, we'll contact you at this email address.

— SitesInc
save@sitesinc.co`,
  };
}

export type GiveawayEntry = { email: string };

export function parseGiveawayEntry(
  body: Record<string, unknown>
): { ok: true; entry: GiveawayEntry } | { ok: false; error: string } {
  const email = normalizeEmail(body?.email);
  if (!isValidEmail(email)) {
    return { ok: false, error: "Please enter a valid email address." };
  }
  return { ok: true, entry: { email } };
}

export type GiveawayResult = {
  status: number;
  body: Record<string, unknown>;
};

/** Save one email-only entry per address and send a short confirmation. */
export async function handleGiveawayEntry(
  rawBody: Record<string, unknown>
): Promise<GiveawayResult> {
  const parsed = parseGiveawayEntry(rawBody);
  if (!parsed.ok) {
    return { status: 400, body: { ok: false, error: parsed.error } };
  }

  const { email } = parsed.entry;
  const leadId = await stableId("lead", `giveaway:${email}`);
  const existing = await findLeadByEmail(email, GIVEAWAY_SOURCE);
  const lead: Lead =
    existing ||
    (await appendLead({
      id: leadId,
      name: "Website giveaway entrant",
      email,
      source: GIVEAWAY_SOURCE,
      createdAt: new Date().toISOString(),
      details: "Website giveaway entry",
    }));

  // Same factory wiring as subscribe, idempotent on duplicate entries.
  const { ensureLeadFactoryProject } = await import("@/lib/factory/intake");
  const projectId = await ensureLeadFactoryProject({
    source: "giveaway",
    label: "Website giveaway entry",
    leadId: lead.id,
    extras: {
      name: lead.name,
      email,
      details: "Website giveaway entry",
    },
  });

  if (existing?.notificationState === "sent") {
    return { status: 200, body: { ok: true, id: lead.id, duplicate: true } };
  }

  const mail = confirmationEmail();
  let mailed = { sent: false };
  try {
    mailed = await sendMail({ to: email, subject: mail.subject, text: mail.text });
    await sendMail({
      to: getNotifyEmail(),
      subject: "New SitesInc website giveaway entry",
      text: `Email: ${email}\nLead ID: ${lead.id}\nSource: ${GIVEAWAY_SOURCE}\nRepeat entry: ${existing ? "yes" : "no"}\nStore: ${storeInfo().backend}\nSMTP configured: ${isMailConfigured() ? "yes" : "no"}`,
    });
  } catch (err) {
    console.error("Giveaway email error:", err);
  }

  await updateLead(lead.id, notificationFailureFields(mailed.sent, isMailConfigured()));

  if (!existing) {
    void emitFactoryEvent(
      "giveaway.entry",
      { leadId: lead.id, projectId: projectId || null, email, source: GIVEAWAY_SOURCE },
      { idempotencyKey: lead.id }
    );
  }

  if (!mailed.sent) {
    return {
      status: 200,
      body: {
        ok: true,
        id: lead.id,
        reused: Boolean(existing),
        warning: "Your entry is saved, but the confirmation email could not be sent yet.",
      },
    };
  }

  return { status: 200, body: { ok: true, id: lead.id, reused: Boolean(existing) } };
}
