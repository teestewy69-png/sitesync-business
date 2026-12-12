"use client";

import { FormEvent, useEffect, useState } from "react";
import { CheckCircle2, Loader2, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { trackEvent, trackLead } from "@/lib/analytics";

/**
 * The one free-audit tab (Tony, 2026-12-11: "audit tab — one on every
 * page also", clarified: the audit tab has email capture under/within it
 * on every page). Exactly one visible free-audit tab per page, same
 * placement and label everywhere, mounted in the root layout. The tab
 * opens a capture panel — website, email AND phone — posting to the
 * existing free-audit route/factory intake.
 * Homepage duplicate audit bands + hero audit CTA were removed the same
 * day (5 audit CTAs -> this 1 tab); the footer audit link was removed
 * for the same reason. Hidden only where the audit itself is the page
 * (/free-website-audit) or mid-transaction (/checkout, /cart, /thank-you).
 * Uncrowded rule: opening this panel closes the engagement widget panel
 * and vice versa (sitesinc:close-capture), so two email fields are never
 * open at the same time.
 */
const HIDDEN_PREFIXES = ["/free-website-audit", "/checkout", "/cart", "/thank-you"];

export default function AuditTab() {
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [url, setUrl] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneConsent, setPhoneConsent] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onClose = (e: Event) => {
      if ((e as CustomEvent).detail !== "audit_tab") setOpen(false);
    };
    window.addEventListener("sitesinc:close-capture", onClose);
    return () => window.removeEventListener("sitesinc:close-capture", onClose);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  if (HIDDEN_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return null;
  }

  function openPanel() {
    window.dispatchEvent(new CustomEvent("sitesinc:close-capture", { detail: "audit_tab" }));
    setOpen(true);
    trackEvent("audit_tab_click", { page_path: pathname });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/free-website-audit/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          url: url.trim(),
          privacy,
          phone: phone.trim(),
          phoneConsent,
          company_website: honeypot,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.error ?? "Something went wrong. Please try again.");
      if (data.id) {
        void fetch("/api/free-website-audit/send", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ leadId: data.id }),
          keepalive: true,
        }).catch(() => {});
      }
      trackEvent("audit_tab_lead", { page_path: pathname, has_phone: Boolean(phone.trim()) });
      trackLead("audit_tab_free_audit", { source: "audit_tab" });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    "w-full rounded-xl bg-surface-elevated px-3 py-2.5 text-sm text-white ring-1 ring-white/10 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand-400";

  if (!open) {
    return (
      <button
        type="button"
        onClick={openPanel}
        data-analytics-cta="free_audit"
        data-analytics-location="audit_tab"
        aria-label="Get a free website audit"
        className="fixed left-0 top-1/2 z-40 -translate-y-1/2 rounded-r-2xl bg-gradient-to-b from-brand-300 to-brand-600 px-2.5 py-4 text-xs font-bold uppercase tracking-widest text-zinc-950 shadow-lg shadow-brand-500/30 transition hover:from-brand-200 hover:to-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-300 [writing-mode:vertical-rl]"
      >
        Free Audit
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-label="Free website audit"
      className="fixed left-4 top-1/2 z-50 w-[22rem] max-w-[calc(100vw-2rem)] -translate-y-1/2 rounded-3xl bg-zinc-950 p-5 text-white shadow-2xl ring-1 ring-white/15"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-base font-semibold">Free website audit</p>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close free audit"
          className="rounded-full p-1 text-slate-400 transition hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-brand-400"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      {done ? (
        <div className="mt-3 flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-300" />
          <p className="text-sm text-slate-200">Got it — watch your inbox. We&rsquo;ll take it from here.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-3 flex flex-col gap-3">
          <p className="text-sm text-slate-300">
            Tell us where to look and where to send the diagnosis.
          </p>
          <label className="text-xs font-medium text-slate-300">
            Your website address
            <input required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="joesplumbing.com" inputMode="url" autoComplete="url" className={`mt-1 ${inputClass}`} />
          </label>
          <label className="text-xs font-medium text-slate-300">
            Your email — results go here
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@yourbusiness.com" autoComplete="email" className={`mt-1 ${inputClass}`} />
          </label>
          <label className="text-xs font-medium text-slate-300">
            Your phone — so we can call or text your results
            <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(909) 555-0123" autoComplete="tel" inputMode="tel" className={`mt-1 ${inputClass}`} />
          </label>
          <label className="flex items-start gap-2 text-xs text-slate-400">
            <input type="checkbox" checked={phoneConsent} onChange={(e) => setPhoneConsent(e.target.checked)} className="mt-0.5" />
            <span>Yes, SitesInc may call or text me about this. Message/data rates may apply; reply STOP to opt out.</span>
          </label>
          <label className="flex items-start gap-2 text-xs text-slate-400">
            <input type="checkbox" checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} className="mt-0.5" />
            <span>
              I agree to the{" "}
              <a href="/privacy" className="font-medium text-brand-300 hover:underline">privacy policy</a>{" "}
              so SitesInc can email me.
            </span>
          </label>
          <div className="hidden" aria-hidden="true">
            <label>
              Company website
              <input type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
            </label>
          </div>
          {error ? (
            <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-200 ring-1 ring-rose-400/25">{error}</p>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-brand-300 to-brand-600 px-5 py-3 text-sm font-semibold text-zinc-950 disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {busy ? "Sending…" : "Email me my free audit"}
          </button>
        </form>
      )}
    </div>
  );
}
