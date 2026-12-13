import dynamic from "next/dynamic";
import type { Metadata } from "next";
import content from "@/content.json";
import Hero from "@/components/Hero";
import Pricing from "@/components/Pricing";
import Outcomes from "@/components/Outcomes";
import Process from "@/components/Process";
import VisualBreak from "@/components/VisualBreak";
import About from "@/components/About";
import Proof from "@/components/Proof";
import FAQ from "@/components/FAQ";
import HubLinks from "@/components/HubLinks";
import FreeResources from "@/components/FreeResources";
import Footer from "@/components/Footer";
import SeoJsonLd from "@/components/SeoJsonLd";
import TradePicker from "@/components/TradePicker";
import BuildRequestTab from "@/components/BuildRequestTab";

export const metadata: Metadata = {
  title: { absolute: content.seo.title },
  description: content.seo.description,
  alternates: { canonical: "/" },
  openGraph: {
    title: content.seo.og.title,
    description: content.seo.og.description,
    url: content.seo.url,
    images: [{ url: content.seo.image }],
  },
  twitter: {
    card: "summary_large_image",
    title: content.seo.twitter.title,
    description: content.seo.twitter.description,
    images: [content.seo.image],
  },
};

const DesignShowcase = dynamic(() => import("@/components/DesignShowcase"), {
  loading: () => (
    <section
      id="designs"
      className="border-t border-white/5 bg-black py-16 text-white sm:py-20"
      aria-busy="true"
    >
      <div className="mx-auto max-w-7xl px-6">
        <div className="h-10 w-48 animate-pulse rounded bg-white/10" />
        <div className="mt-4 h-5 w-full max-w-xl animate-pulse rounded bg-white/5" />
        <div className="mt-8 h-[28rem] animate-pulse rounded-[30px] bg-white/5" />
      </div>
    </section>
  ),
});

/** Homepage composition. The free audit and giveaway signup tabs are mounted sitewide in the root layout. */
export default function Home() {
  return (
    <>
      <SeoJsonLd />
      <BuildRequestTab />
      <Hero />
      <TradePicker />
      <DesignShowcase />
      <Pricing />
      <Outcomes />
      <Process />
      <VisualBreak />
      <About />
      <Proof />
      <FAQ />
      <FreeResources />
      <HubLinks />
      <Footer />
    </>
  );
}
