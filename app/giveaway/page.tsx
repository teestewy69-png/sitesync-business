import type { Metadata } from "next";
import SitePage from "@/components/SitePage";
import OrgJsonLd from "@/components/OrgJsonLd";
import GiveawayEntryForm from "@/components/GiveawayEntryForm";
import { drawDateText } from "@/lib/giveaway-round";
import { LOCATIONS_ORIGIN } from "@/lib/locations";
import { OG_IMAGE } from "@/lib/og-image";

const title = "SitesInc Website Giveaway — Enter Free";

/**
 * Computed per request (the page is force-dynamic): the description names
 * the NEXT drawing, so search/AI snippets never advertise a drawing date
 * that has already passed. No prize is named here — Tony provides the
 * exact prize wording.
 */
function description(): string {
  return `Enter free in the SitesInc Website Giveaway — no purchase necessary. Next drawing: ${drawDateText()}. Enter with your email.`;
}

export function generateMetadata(): Metadata {
  const desc = description();
  return {
    title,
    description: desc,
    alternates: { canonical: `${LOCATIONS_ORIGIN}/giveaway` },
    robots: { index: true, follow: true },
    openGraph: { title, description: desc, url: `${LOCATIONS_ORIGIN}/giveaway`, images: [OG_IMAGE] },
    twitter: { card: "summary_large_image", title: title, description: desc, images: [OG_IMAGE] },
  };
}

export const dynamic = "force-dynamic";

export default function GiveawayPage() {
  // Conservative WebPage schema: states only what the page states. The page
  // does not name a prize in schema, so no Offer/price is claimed here.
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
      <section className="mx-auto max-w-xl px-6 py-16 text-center">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          SitesInc Website Giveaway
        </h1>
        <GiveawayEntryForm />
        <p className="mt-6 text-sm text-slate-400">
          Drawing: {drawDateText()}
        </p>
      </section>
    </SitePage>
  );
}
