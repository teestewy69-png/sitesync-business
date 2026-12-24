import type { Metadata } from "next";
import Link from "next/link";
import SitePage from "@/components/SitePage";
import OrgJsonLd from "@/components/OrgJsonLd";
import GiveawayEntryForm from "@/components/GiveawayEntryForm";
import { drawDateText } from "@/lib/giveaway-round";
import { LOCATIONS_ORIGIN } from "@/lib/locations";
import { OG_IMAGE } from "@/lib/og-image";

const title = "Win a Free Small Business Website | SitesInc";
function description(): string {
  return `Enter the Sitesinc Website Giveaway with your email. Every two weeks, one small business can win a professionally built website valued at $1,995. Next drawing: ${drawDateText()}.`;
}

export function generateMetadata(): Metadata {
  const desc = description();
  return {
    title,
    description: desc,
    alternates: { canonical: `${LOCATIONS_ORIGIN}/giveaway` },
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description: desc,
      url: `${LOCATIONS_ORIGIN}/giveaway`,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: desc,
      images: [OG_IMAGE],
    },
  };
}

export const dynamic = "force-dynamic";

const BENEFITS = [
  {
    number: "01",
    title: "A professional first impression",
    copy: "A polished website designed to present your business, services and brand with confidence.",
  },
  {
    number: "02",
    title: "Designed for every screen",
    copy: "A responsive experience for customers visiting from phones, tablets and desktop computers.",
  },
  {
    number: "03",
    title: "Clear paths to contact you",
    copy: "Thoughtful page structure and calls to action that help visitors understand what you offer and how to reach you.",
  },
];

export default function GiveawayPage() {
  const drawing = drawDateText();
  const webPageJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${LOCATIONS_ORIGIN}/giveaway#webpage`,
    url: `${LOCATIONS_ORIGIN}/giveaway`,
    name: title,
    description: description(),
    isPartOf: { "@id": `${LOCATIONS_ORIGIN}/#website` },
    about: { "@id": `${LOCATIONS_ORIGIN}/#organization` },
  };

  return (
    <SitePage>
      <OrgJsonLd />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webPageJsonLd) }}
      />

      <section className="relative isolate overflow-hidden border-b border-brand-500/20 bg-[#080807]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(ellipse at 72% 18%, rgba(212,164,74,.22), transparent 42%), linear-gradient(rgba(255,255,255,.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.025) 1px, transparent 1px)",
            backgroundSize: "auto, 48px 48px, 48px 48px",
          }}
        />
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-16 sm:py-24 lg:grid-cols-[1.1fr_.9fr] lg:gap-16 lg:py-28">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-brand-400/30 bg-brand-400/10 px-4 py-2 text-xs font-bold uppercase tracking-[.2em] text-brand-200">
              <span className="h-2 w-2 rounded-full bg-brand-300 shadow-[0_0_14px_#ecd06a]" />
              Every two weeks · One small business winner
            </p>
            <h1 className="mt-7 max-w-3xl text-5xl font-semibold leading-[1.02] tracking-[-.055em] text-white sm:text-6xl lg:text-7xl">
              Your business deserves a website.
              <span className="mt-2 block bg-gradient-to-r from-brand-200 via-brand-400 to-brand-600 bg-clip-text text-transparent">
                Win one. We’ll build it.
              </span>
            </h1>
            <p className="mt-7 max-w-2xl text-lg leading-8 text-slate-300 sm:text-xl">
              Sitesinc is giving one small business a professionally built website every two weeks.
              Enter with your email address. No complicated application and no purchase necessary.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                href="#enter"
                className="inline-flex items-center justify-center rounded-xl bg-gradient-to-b from-brand-200 to-brand-500 px-7 py-4 text-sm font-extrabold uppercase tracking-wide text-zinc-950 shadow-glow transition hover:brightness-110"
              >
                Enter the giveaway <span aria-hidden="true" className="ml-2">→</span>
              </Link>
              <Link
                href="/free-website-audit"
                className="inline-flex items-center justify-center rounded-xl border border-brand-400/60 px-7 py-4 text-sm font-bold text-brand-200 transition hover:bg-brand-400/10"
              >
                Get a free website audit
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 border-t border-white/10 pt-6 text-sm text-slate-400">
              <span><strong className="text-brand-300">Next drawing:</strong> {drawing}</span>
              <span><strong className="text-brand-300">Entry:</strong> Email only</span>
              <a href="https://sitesinc.co" className="font-semibold text-brand-300 hover:text-brand-200">Sitesinc.co ↗</a>
            </div>
          </div>

          <div id="enter" className="scroll-mt-28">
            <div className="relative rounded-[2rem] border border-brand-300/40 bg-gradient-to-br from-[#242016] via-[#11100d] to-[#090909] p-1 shadow-[0_30px_100px_rgba(0,0,0,.6)]">
              <div className="rounded-[1.8rem] border border-white/5 bg-[#0d0d0c] px-6 py-8 sm:px-9 sm:py-10">
                <div className="flex items-center justify-between gap-4">
                  <p className="text-xs font-bold uppercase tracking-[.22em] text-brand-300">The Sitesinc giveaway</p>
                  <span className="rounded-full border border-brand-400/30 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-200">Free entry</span>
                </div>
                <h2 className="mt-6 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  Your next website could be on us.
                </h2>
                <p className="mt-3 text-base leading-7 text-slate-400">
                  Enter your email below. We’ll send confirmation and contact the selected winner directly.
                </p>
                <GiveawayEntryForm />
                <p className="mt-5 text-center text-xs leading-5 text-slate-500">
                  No purchase necessary. Your email is used to administer this giveaway and contact you about your entry.
                </p>
                <div className="mt-8 border-t border-white/10 pt-5 text-center">
                  <p className="text-xs uppercase tracking-[.18em] text-slate-500">Presented by</p>
                  <a href="https://sitesinc.co" className="mt-1 inline-block text-lg font-black tracking-[.12em] text-brand-300 hover:text-brand-200">
                    SITESINC.CO
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-white/5 bg-[#0c0b09] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[.22em] text-brand-300">The prize</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-5xl">
              A stronger online presence starts here.
            </h2>
            <p className="mt-5 text-lg leading-8 text-slate-400">
              One selected small business receives a professional website build from Sitesinc.
              A website designed to make a strong first impression and give customers a clear way to learn about the business.
            </p>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {BENEFITS.map((item) => (
              <article key={item.number} className="rounded-2xl border border-white/10 bg-white/[.035] p-7 transition hover:border-brand-400/40">
                <p className="text-sm font-black tracking-[.2em] text-brand-400">{item.number}</p>
                <h3 className="mt-5 text-xl font-semibold text-white">{item.title}</h3>
                <p className="mt-3 text-sm leading-7 text-slate-400">{item.copy}</p>
              </article>
            ))}
          </div>
          <p className="mt-8 text-sm text-slate-400">
            <span className="font-bold text-brand-300">$1,995 standard website build price.</span>
            {" "}Prize scope, eligibility and any exclusions will be governed by the official giveaway rules.
          </p>
        </div>
      </section>

      <section className="border-b border-white/5 bg-[#090909] py-16 sm:py-20">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 lg:grid-cols-[.8fr_1.2fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.22em] text-brand-300">How it works</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Three steps. One simple entry.
            </h2>
          </div>
          <div className="grid gap-6 sm:grid-cols-3">
            {[
              ["01", "Enter", "Submit your email address using the form."],
              ["02", "We draw", "A winner is selected every two weeks."],
              ["03", "We build", "The winner coordinates with Sitesinc on the website build."],
            ].map(([number, heading, copy]) => (
              <div key={number} className="border-l border-brand-400/50 pl-5">
                <p className="text-2xl font-black text-brand-400">{number}</p>
                <h3 className="mt-3 font-semibold text-white">{heading}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-400">{copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[radial-gradient(ellipse_at_80%_20%,rgba(212,164,74,.13),transparent_45%),#100f0d] py-16 sm:py-20">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[.22em] text-brand-300">Already have a website?</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Find out what could be working harder.
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-300">
              Request a free Sitesinc website audit. We’ll review key areas of your site and send the findings to your inbox.
            </p>
            <p className="mt-3 text-sm text-slate-500">
              Or explore professional small-business websites starting at our straightforward $1,995 build price.
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row lg:flex-col">
            <Link href="/free-website-audit" className="rounded-xl bg-gradient-to-b from-brand-200 to-brand-500 px-6 py-4 text-center text-sm font-extrabold text-zinc-950 transition hover:brightness-110">
              Request a free audit →
            </Link>
            <a href="https://sitesinc.co" className="rounded-xl border border-brand-400/50 px-6 py-4 text-center text-sm font-bold text-brand-200 transition hover:bg-brand-400/10">
              Visit Sitesinc.co
            </a>
          </div>
        </div>
      </section>

      <section className="border-t border-white/5 bg-[#080807] py-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-6 text-xs leading-6 text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>Sitesinc.co · Professional websites for small businesses.</p>
          <p>Drawing: {drawing} · No purchase necessary.</p>
        </div>
      </section>
    </SitePage>
  );
}
