"use client";

import { FormEvent, useEffect, useState } from "react";
import { CheckCircle2, Gift, Loader2, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { trackLead } from "@/lib/analytics";

/** Sitewide email-only signup using the existing giveaway entry route. */
export default function GiveawaySignupTab() {
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [warning, setWarning] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onClose = (event: Event) => {
      if ((event as CustomEvent).detail !== "giveaway_signup") setOpen(false);
    };
    window.addEventListener("sitesinc:close-capture", onClose);
    return () => window.removeEventListener("sitesinc:close-capture", onClose);
  }, []);

  useEffect(() => {
    setOpen(false);
    setDone(false);
    setError("");
  }, [pathname]);

  if (pathname === "/giveaway" || pathname.startsWith("/giveaway/")) return null;\n\n  function openPanel() {
    window.dispatchEvent(new CustomEvent("sitesinc:close-capture", { detail: "giveaway_signup" }));
    setOpen(true);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || done) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/giveaway", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), company_website: honeypot }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || data?.ok === false) {
        throw new Error(data?.error || "We couldn't save your signup. Please try again.");
      }
      setWarning(Boolean(data?.warning));
      setDone(true);
      trackLead("giveaway_entry", { source: "giveaway-2026", page_path: pathname });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openPanel}
        aria-label="Open giveaway email signup"
        data-analytics-cta="giveaway_signup"
        data-analytics-location="sitewide_tab"
        className="fixed right-0 top-[62%] z-40 rounded-l-2xl bg-gradient-to-b from-brand-300 to-brand-600 px-2.5 py-4 text-xs font-bold uppercase tracking-widest text-zinc-950 shadow-lg shadow-brand-500/30 [writing-mode:vertical-rl]"
      >
        Giveaway Signup
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label="Giveaway email signup"
          className="fixed right-4 top-1/2 z-50 w-[22rem] max-w-[calc(100vw-2rem)] -translate-y-1/2 rounded-3xl bg-zinc-950 p-5 text-white shadow-2xl ring-1 ring-white/15"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-base font-semibold">
                <Gift className="h-5 w-5 text-brand-300" />
                Enter the SitesInc giveaway
              </p>
              <p className="mt-1 text-sm text-slate-400">Sign up with your email address. No purchase is required.</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close giveaway signup" className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white">
              <X className="h-5 w-5" />
            </button>
          </div>
          {done ? (
            <div className="mt-4 flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-300" />
              <p className="text-sm text-slate-200">
                {warning
                  ? "Your signup is saved, but the confirmation email could not be sent yet."
                  : "You're signed up. Check your inbox for the confirmation email."}
              </p>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
              <label className="text-xs font-medium text-slate-300">
                Email address
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@yourbusiness.com"
                  autoComplete="email"
                  className="mt-1 w-full rounded-xl bg-surface-elevated px-3 py-2.5 text-sm text-white ring-1 ring-white/10 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand-400"
                />
              </label>
              <div className="hidden" aria-hidden="true">
                <label>Company website<input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(event) => setHoneypot(event.target.value)} /></label>
              </div>
              <p className="text-xs text-slate-500">By signing up, you agree to our <a href="/privacy" className="text-brand-300 hover:underline">privacy policy</a>.</p>
              {error ? <p role="alert" className="text-sm text-rose-300">{error}</p> : null}
              <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-brand-300 to-brand-600 px-5 py-3 text-sm font-semibold text-zinc-950 disabled:opacity-60">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {busy ? "Signing up…" : "Sign up for the giveaway"}
              </button>
            </form>
          )}
        </div>
      ) : null}
    </>
  );
}
