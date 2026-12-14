"use client";

import { FormEvent, useEffect, useState } from "react";
import { CheckCircle2, Loader2, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { trackLead } from "@/lib/analytics";

/** Homepage-only build request. Saves the lead/project before sending the visitor to checkout. */
export default function BuildRequestTab() {
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [business, setBusiness] = useState("");
  const [website, setWebsite] = useState("");
  const [goals, setGoals] = useState("");
  const [privacy, setPrivacy] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onClose = (event: Event) => {
      if ((event as CustomEvent).detail !== "build_request") setOpen(false);
    };
    window.addEventListener("sitesinc:close-capture", onClose);
    return () => window.removeEventListener("sitesinc:close-capture", onClose);
  }, []);

  function openPanel() {
    window.dispatchEvent(new CustomEvent("sitesinc:close-capture", { detail: "build_request" }));
    setOpen(true);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || done) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          privacy,
          source: "build_request_tab",
          goals: goals.trim(),
          details: `Business: ${business.trim() || "Not provided"}\nCurrent website: ${website.trim() || "Not provided"}`,
          company_website: honeypot,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || data?.ok === false) {
        throw new Error(data?.error || "We couldn't save your request. Please try again.");
      }
      if (data?.id) {
        void fetch("/api/subscribe/notify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ leadId: data.id }),
          keepalive: true,
        }).catch(() => {});
      }
      trackLead("website_build_request", { source: "build_request_tab", page_path: pathname });
      setDone(true);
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
        aria-label="Request a website build"
        data-analytics-cta="request_website_build"
        data-analytics-location="homepage_tab"
        className="fixed right-0 top-[34%] z-40 rounded-l-2xl bg-gradient-to-b from-brand-300 to-brand-600 px-2.5 py-4 text-xs font-bold uppercase tracking-widest text-zinc-950 shadow-lg shadow-brand-500/30 [writing-mode:vertical-rl]"
      >
        Request a Website Build
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label="Request a website build"
          className="fixed right-4 top-1/2 z-50 w-[22rem] max-w-[calc(100vw-2rem)] -translate-y-1/2 rounded-3xl bg-zinc-950 p-5 text-white shadow-2xl ring-1 ring-white/15"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-base font-semibold">Request a Website Build</p>
              <p className="mt-1 text-sm text-slate-400">Tell us what you need. Your request is saved before checkout.</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close build request" className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white">
              <X className="h-5 w-5" />
            </button>
          </div>
          {done ? (
            <div className="mt-4">
              <p className="flex items-center gap-2 text-sm text-brand-200"><CheckCircle2 className="h-5 w-5" /> Your build request is saved.</p>
              <a href="/checkout" className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-b from-brand-300 to-brand-600 px-5 py-3 text-sm font-semibold text-zinc-950">Continue to secure checkout</a>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
              <label className="text-xs font-medium text-slate-300">Your name<input required value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" className="mt-1 w-full rounded-xl bg-surface-elevated px-3 py-2.5 text-sm text-white ring-1 ring-white/10" /></label>
              <label className="text-xs font-medium text-slate-300">Email address<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" className="mt-1 w-full rounded-xl bg-surface-elevated px-3 py-2.5 text-sm text-white ring-1 ring-white/10" /></label>
              <label className="text-xs font-medium text-slate-300">Business name (optional)<input value={business} onChange={(event) => setBusiness(event.target.value)} className="mt-1 w-full rounded-xl bg-surface-elevated px-3 py-2.5 text-sm text-white ring-1 ring-white/10" /></label>
              <label className="text-xs font-medium text-slate-300">Current website (optional)<input value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="yourbusiness.com" className="mt-1 w-full rounded-xl bg-surface-elevated px-3 py-2.5 text-sm text-white ring-1 ring-white/10" /></label>
              <label className="text-xs font-medium text-slate-300">What should your website do?<textarea required value={goals} onChange={(event) => setGoals(event.target.value)} rows={3} className="mt-1 w-full rounded-xl bg-surface-elevated px-3 py-2.5 text-sm text-white ring-1 ring-white/10" /></label>
              <label className="flex items-start gap-2 text-xs text-slate-400"><input type="checkbox" required checked={privacy} onChange={(event) => setPrivacy(event.target.checked)} className="mt-0.5" /><span>I agree to the <a href="/privacy" className="text-brand-300 hover:underline">privacy policy</a> and authorize SitesInc to contact me about this request.</span></label>
              <div className="hidden" aria-hidden="true"><label>Company website<input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(event) => setHoneypot(event.target.value)} /></label></div>
              {error ? <p role="alert" className="text-sm text-rose-300">{error}</p> : null}
              <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-brand-300 to-brand-600 px-5 py-3 text-sm font-semibold text-zinc-950 disabled:opacity-60">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {busy ? "Saving request…" : "Save request and continue"}
              </button>
            </form>
          )}
        </div>
      ) : null}
    </>
  );
}
