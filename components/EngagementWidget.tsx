"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { CheckCircle2, Loader2, MessageCircle, X } from "lucide-react";
import { trackEvent, trackLead } from "@/lib/analytics";

/**
 * Sitewide engagement widget (Tony, 2026-12-10 brainstorm, polished;
 * 2026-12-11: "I need it on every page. I want it visible." — mounted in
 * the root layout, so every public page carries visible email+phone
 * capture):
 * "Need any help? Looking for anything in particular? Do you already have
 * a website? We offer a free audit — once we diagnose it, we can help
 * optimize your current site, or offer a more cost-effective, optimized
 * new site ready for business, without worries about future upgrade
 * costs and breakdowns."
 *
 * Guided flow, one question at a time, dismissible, never crowded:
 *   need → has website? → free audit capture (existing audit route) or
 *   $1,995 build capture (existing subscribe/factory intake).
 * Copy makes no guarantee: monitoring/maintenance is described as what
 * it is (updates, checks, fixes handled for you), not "never breaks".
 * GA events: widget_open, widget_answer, widget_lead (+ generate_lead),
 * each with page_path. No PII in analytics params.
 *
 * Crowding rule: the launcher pill is visible immediately on every page,
 * but the panel NEVER auto-opens — click only. On pages that already carry
 * their own email form (giveaway, contact, audit, book, guide, checklist,
 * checkout) that keeps exactly one open email field at a time: the page
 * form, with the widget as a quiet launcher, not a second competing form.
 * Opening the audit tab closes this panel and vice versa
 * (sitesinc:close-capture), so two capture fields never show at once.
 */

type Step = "need" | "hasSite" | "audit" | "build" | "done";
type Need = "new_site" | "fix_site" | "looking";

const DISMISS_KEY = "sitesinc-widget-dismissed";

/** Pages with their own email form: widget stays launcher-only there. */
const FORM_PAGE_PREFIXES = [
  "/giveaway",
  "/contact",
  "/free-website-audit",
  "/free-book",
  "/free-guide",
  "/start",
  "/checkout",
  "/cart",
];

function isFormPage(pathname: string): boolean {
  return FORM_PAGE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export default function EngagementWidget() {
  const pathname = usePathname() || "/";
  const formPage = isFormPage(pathname);
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("need");
  const [need, setNeed] = useState<Need | "">("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [url, setUrl] = useState("");
  const [privacy, setPrivacy] = useState(false);
  const [phone, setPhone] = useState("");
  const [phoneConsent, setPhoneConsent] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);

  // Launcher visible immediately on every page (Tony, 2026-12-11). The
  // panel itself never auto-opens, on form pages or anywhere else.
  // Never reappear in a session after dismissal.
  useEffect(() => {
    try {
      if (sessionStorage.getItem(DISMISS_KEY)) return;
    } catch {
      // storage blocked: still show once
    }
    setVisible(true);
  }, []);

  // Navigating to another page closes an open panel; the launcher stays.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onClose = (e: Event) => {
      if ((e as CustomEvent).detail !== "widget") setOpen(false);
    };
    window.addEventListener("sitesinc:close-capture", onClose);
    return () => window.removeEventListener("sitesinc:close-capture", onClose);
  }, []);

  useEffect(() => {
    if (open) panelRef.current?.querySelector<HTMLElement>("button, input")?.focus();
  }, [open, step]);

  if (!visible) return null;

  function dismiss() {
    setOpen(false);
    setVisible(false);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
    trackEvent("widget_dismiss", { step, page_path: pathname, form_page: formPage });
  }

  function openPanel() {
    window.dispatchEvent(new CustomEvent("sitesinc:close-capture", { detail: "widget" }));
    setOpen(true);
    trackEvent("widget_open", { step, page_path: pathname, form_page: formPage });
  }

  function answerNeed(value: Need) {
    setNeed(value);
    trackEvent("widget_answer", { question: "need", answer: value, page_path: pathname });
    setStep("hasSite");
  }

  function answerHasSite(has: boolean) {
    trackEvent("widget_answer", { question: "has_website", answer: has ? "yes" : "no", page_path: pathname });
    setStep(has ? "audit" : "build");
  }

  async function submitAudit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/free-website-audit/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || undefined,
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
      trackEvent("widget_lead", { path: "free_audit", need, has_phone: Boolean(phone.trim()), page_path: pathname });
      trackLead("widget_free_audit", { source: "engagement_widget" });
      setStep("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submitBuild(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          privacy,
          phone: phone.trim(),
          phoneConsent,
          goals: need === "fix_site" ? "Optimize or replace my current website" : "New website build",
          company_website: honeypot,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || data?.ok === false) throw new Error(data?.error ?? "Something went wrong. Please try again.");
      trackEvent("widget_lead", { path: "build_request", need, has_phone: Boolean(phone.trim()), page_path: pathname });
      trackLead("widget_build_request", { source: "engagement_widget" });
      setStep("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    "w-full rounded-xl bg-surface-elevated px-3 py-2.5 text-sm text-white ring-1 ring-white/10 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand-400";
  const optionClass =
    "w-full rounded-xl px-4 py-3 text-left text-sm font-medium text-white ring-1 ring-white/15 transition hover:bg-white/5 hover:ring-brand-400/60 focus:outline-none focus:ring-2 focus:ring-brand-400";

  return (
    <div className="fixed bottom-4 right-4 z-50 flex max-w-[calc(100vw-2rem)] flex-col items-end gap-3 sm:bottom-6 sm:right-6">
      {open ? (
        <div
          ref={panelRef}
          role="dialog"
          aria-label="SitesInc help"
          className="w-[22rem] max-w-full rounded-3xl bg-zinc-950 p-5 text-white shadow-2xl ring-1 ring-white/15"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-base font-semibold">Need any help?</p>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Close help"
              className="rounded-full p-1 text-slate-400 transition hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-brand-400"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {step === "need" ? (
            <div className="mt-3 flex flex-col gap-2">
              <p className="text-sm text-slate-300">Looking for anything in particular?</p>
              <button type="button" className={optionClass} onClick={() => answerNeed("new_site")}>
                I need a website for my business
              </button>
              <button type="button" className={optionClass} onClick={() => answerNeed("fix_site")}>
                My current site isn&rsquo;t bringing in calls
              </button>
              <button type="button" className={optionClass} onClick={() => answerNeed("looking")}>
                Just looking around
              </button>
            </div>
          ) : null}

          {step === "hasSite" ? (
            <div className="mt-3 flex flex-col gap-2">
              <p className="text-sm text-slate-300">Do you already have a website?</p>
              <button type="button" className={optionClass} onClick={() => answerHasSite(true)}>
                Yes — audit it free
              </button>
              <button type="button" className={optionClass} onClick={() => answerHasSite(false)}>
                No — I need one built
              </button>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                We offer a free audit. Once we diagnose your site, we can help optimize it — or
                build a more cost-effective, optimized new site, ready for business, with
                monitoring available so updates and breakdowns are handled for you.
              </p>
            </div>
          ) : null}

          {step === "audit" ? (
            <form onSubmit={submitAudit} className="mt-3 flex flex-col gap-3">
              <p className="text-sm text-slate-300">
                Free audit: tell us where to look and where to send the diagnosis.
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
              <PrivacyRow privacy={privacy} setPrivacy={setPrivacy} />
              <Honeypot value={honeypot} setValue={setHoneypot} />
              {error ? <ErrorRow message={error} /> : null}
              <SubmitButton busy={busy} label="Email me my free audit" />
            </form>
          ) : null}

          {step === "build" ? (
            <form onSubmit={submitBuild} className="mt-3 flex flex-col gap-3">
              <p className="text-sm text-slate-300">
                A complete site for $1,995 flat — 50% to start, 50% at launch, and the code is
                yours. Tell us where to reach you.
              </p>
              <label className="text-xs font-medium text-slate-300">
                Your name
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" className={`mt-1 ${inputClass}`} />
              </label>
              <label className="text-xs font-medium text-slate-300">
                Your email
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
              <PrivacyRow privacy={privacy} setPrivacy={setPrivacy} />
              <Honeypot value={honeypot} setValue={setHoneypot} />
              {error ? <ErrorRow message={error} /> : null}
              <SubmitButton busy={busy} label="Start my website build" />
              <a href="tel:+19093231575" data-analytics-cta="call" data-analytics-location="widget" className="text-center text-sm font-medium text-brand-300 hover:underline">
                Prefer to talk? Call (909) 323-1575
              </a>
            </form>
          ) : null}

          {step === "done" ? (
            <div className="mt-3 flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-300" />
              <p className="text-sm text-slate-200">
                Got it — watch your inbox. We&rsquo;ll take it from here.
              </p>
            </div>
          ) : null}
        </div>
      ) : (
        <button
          type="button"
          onClick={openPanel}
          data-analytics-cta="widget_open"
          data-analytics-location="sitewide"
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-b from-brand-300 to-brand-600 px-5 py-3 text-sm font-semibold text-zinc-950 shadow-lg shadow-brand-500/30 transition hover:from-brand-200 hover:to-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-300"
        >
          <MessageCircle className="h-5 w-5" /> Need any help?
        </button>
      )}
    </div>
  );
}

function PrivacyRow({ privacy, setPrivacy }: { privacy: boolean; setPrivacy: (v: boolean) => void }) {
  return (
    <label className="flex items-start gap-2 text-xs text-slate-400">
      <input type="checkbox" checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} className="mt-0.5" />
      <span>
        I agree to the{" "}
        <a href="/privacy" className="font-medium text-brand-300 hover:underline">privacy policy</a>{" "}
        so SitesInc can email me.
      </span>
    </label>
  );
}

function Honeypot({ value, setValue }: { value: string; setValue: (v: string) => void }) {
  return (
    <div className="hidden" aria-hidden="true">
      <label>
        Company website
        <input type="text" tabIndex={-1} autoComplete="off" value={value} onChange={(e) => setValue(e.target.value)} />
      </label>
    </div>
  );
}

function ErrorRow({ message }: { message: string }) {
  return <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-200 ring-1 ring-rose-400/25">{message}</p>;
}

function SubmitButton({ busy, label }: { busy: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-brand-300 to-brand-600 px-5 py-3 text-sm font-semibold text-zinc-950 disabled:opacity-60"
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
      {busy ? "Sending…" : label}
    </button>
  );
}
