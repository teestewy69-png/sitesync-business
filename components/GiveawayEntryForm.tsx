"use client";

import { FormEvent, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { trackLead } from "@/lib/analytics";
import { drawDateText } from "@/lib/giveaway-round";

type Status = "idle" | "loading" | "success" | "error";

/** Email-only entry for the SitesInc website giveaway. */
export default function GiveawayEntryForm() {
  const [email, setEmail] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [warning, setWarning] = useState(false);
  const submitting = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || status === "success") return;
    submitting.current = true;
    setStatus("loading");
    setErrorMessage("");

    try {
      const res = await fetch("/api/giveaway", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, company_website: honeypot }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? "Something went wrong. Please try again.");
      setWarning(Boolean(data?.warning));
      setStatus("success");
      trackLead("giveaway_entry", { source: "giveaway-2026" });
    } catch (err) {
      submitting.current = false;
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  if (status === "success") {
    return (
      <div className="mx-auto mt-8 max-w-md rounded-xl bg-brand-500/10 px-5 py-5 text-center ring-1 ring-brand-500/25">
        <p className="flex items-center justify-center gap-2 text-sm font-medium text-brand-200">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          You're entered.
        </p>
        <p className="mt-2 text-sm text-slate-300">
          {warning
            ? "Your entry is saved, but the confirmation email could not be sent yet."
            : `Confirmation sent. The drawing is ${drawDateText()}.`}
        </p>
      </div>
    );
  }

  const inputClass =
    "w-full rounded-xl bg-surface-elevated px-4 py-3 text-white ring-1 ring-white/10 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand-400";

  return (
    <form onSubmit={handleSubmit} className="mx-auto mt-8 flex max-w-md flex-col gap-3">
      <label className="sr-only" htmlFor="giveaway-email">Email address</label>
      <input
        id="giveaway-email"
        type="email"
        name="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email address"
        autoComplete="email"
        className={inputClass}
      />
      <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
        <label htmlFor="giveaway-company-website">Company website</label>
        <input
          id="giveaway-company-website"
          type="text"
          name="company_website"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>
      <button
        type="submit"
        disabled={status === "loading"}
        className="rounded-xl bg-gradient-to-b from-brand-300 to-brand-600 px-6 py-3 text-sm font-semibold text-zinc-950 shadow-glow transition hover:from-brand-200 hover:to-brand-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {status === "loading" ? "Entering..." : "Enter Giveaway"}
      </button>
      {status === "error" && <p className="text-sm text-red-400">{errorMessage}</p>}
    </form>
  );
}
