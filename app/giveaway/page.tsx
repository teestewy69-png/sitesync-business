import type { Metadata } from "next";
import SitePage from "@/components/SitePage";
import OrgJsonLd from "@/components/OrgJsonLd";
import GiveawayEntryForm from "@/components/GiveawayEntryForm";
import { DRAW_DATE_TEXT } from "@/lib/giveaway";
import { LOCATIONS_ORIGIN } from "@/lib/locations";
import { OG_IMAGE } from "@/lib/og-image";

const title = "SitesInc Website Giveaway";
const description = "Enter the SitesInc website giveaway.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: `${LOCATIONS_ORIGIN}/giveaway` },
  robots: { index: true, follow: true },
  openGraph: { title, description, url: `${LOCATIONS_ORIGIN}/giveaway`, images: [OG_IMAGE] },
  twitter: { card: "summary_large_image", title: title, description: description, images: [OG_IMAGE] },
};

export const dynamic = "force-dynamic";

export default function GiveawayPage() {
  // Conservative WebPage schema: states only what the page states. The page
  // does not name a prize, so no Offer/price is claimed here.
  const webPageJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${LOCATIONS_ORIGIN}/giveaway#webpage`,
    url: `${LOCATIONS_ORIGIN}/giveaway`,
    name: title,
    description: `${description} Drawing: ${DRAW_DATE_TEXT}.`,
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
      <section className="mx-auto max-w-xl px-6 py-16 text-center">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          SitesInc Website Giveaway
        </h1>
        <GiveawayEntryForm />
        <p className="mt-6 text-sm text-slate-400">
          Drawing: {DRAW_DATE_TEXT}
        </p>
      </section>
    </SitePage>
  );
}
