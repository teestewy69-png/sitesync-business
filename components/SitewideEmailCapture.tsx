"use client";

import { FormEvent, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { CheckCircle2, Loader2, Mail } from "lucide-react";
import { trackLead } from "@/lib/analytics";

/**
 * Standalone email capture, visible on every public page without a click
 * (Tony, 2026-12-11 corrected spec: the capture itself is sitewide, outside
 * the engagement widget; one email capture also stays inside the widget for
 * visitors who click it, and exactly one free-audit tab stays on the page).
 * Mounted in the root layout inside HideOnClientSite, so it never shows on
 * the factory workshop (/app), client previews, or client domains.
 *
 * Slim in-flow band under the ticker: always visible, never a popup, and it
 * does not crowd the audit tab (left edge) or the widget launcher
 * (bottom-right) — opening either panel never duplicates this field.
 * Posts to the existing subscribe lead + factory intake endpoint.
 * GA: generate_lead via trackLead after the lead is saved. No PII in params.
 */
export default function SitewideEmailCapture() {
  const pathname = usePathname() || "/";
  const [email, setEmail] = useState("");
  const [privacy, setPrivacy] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const idempotencyKey = useRef("");
  const submitting = useRef(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (submitting.current || done) return;
    submitting.current = true;
    if (!idempotencyKey.current) {
      idempotencyKey.current =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey.current,
        },
        body: JSON.stringify({
          email: email.trim(),
          privacy,
          source: "sitewide_email_capture",
          goals: "Sitewide email capture",
          company_website: honeypot,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || data?.ok === false) {
        throw new Error(data?.error ?? "Something went wrong. Please try again.");
      }
      if (data?.id) {
        void fetch("/api/subscribe/notify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ leadId: data.id }),
          keepalive: true,
        }).catch(() => {});
      }
      trackLead("sitewide_email_capture", { source: "sitewide_email_capture", page_path: pathname });
      setDone(true);
    } catch (err) {
      submitting.current = false;
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="SitesInc email capture"
      data-sitewide-email-capture="true"
      className="border-b border-white/5 bg-zinc-950/60"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        {done ? (
          <p className="flex items-center gap-2 text-sm font-medium text-brand-200">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-brand-300" />
            Got it — watch your inbox. We&rsquo;ll take it from here.
          </p>
        ) : (
          <form onSubmit={submit} className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
            <label htmlFor="sitewide-email-capture-email" className="flex items-center gap-2 text-sm font-medium text-slate-200">
              <Mail className="h-4 w-4 text-brand-300" />
              Get SitesInc website tips by email
            </label>
            <input
              id="sitewide-email-capture-email"
              type="email"
              name="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@yourbusiness.com"
              autoComplete="email"
              className="w-64 max-w-full rounded-xl bg-surface-elevated px-3 py-2 text-sm text-white ring-1 ring-white/10 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand-400"
            />
            <label className="flex items-center gap-1.5 text-xs text-slate-400">
              <input
                type="checkbox"
                name="privacy"
                required
                checked={privacy}
                onChange={(e) => setPrivacy(e.target.checked)}
              />
              <span>
                I agree to the{" "}
                <a href="/privacy" className="font-medium text-brand-300 hover:underline">
                  privacy policy
                </a>
              </span>
            </label>
            <div className="hidden" aria-hidden="true">
              <label>
                Company website
                <input
                  type="text"
                  name="company_website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={busy}
              data-analytics-cta="sitewide_email_capture"
              data-analytics-location="sitewide"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-brand-300 to-brand-600 px-4 py-2 text-sm font-semibold text-zinc-950 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {busy ? "Sending…" : "Email me"}
            </button>
            {error ? (
              <p role="alert" className="w-full text-center text-sm text-red-400">
                {error}
              </p>
            ) : null}
          </form>
        )}
      </div>
    </section>
  );
}
