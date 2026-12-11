import type { Metadata } from "next";
import { OG_IMAGE } from "@/lib/og-image";
import content from "@/content.json";
import EmailCapture from "@/components/EmailCapture";
import SitePage from "@/components/SitePage";
import OrgJsonLd from "@/components/OrgJsonLd";

export const metadata: Metadata = {
  title: "Contact SitesInc | Call (909) 323-1575",
  description: content.contact.subtitle,
  alternates: { canonical: "/contact" },
  openGraph: {
    title: "Contact SitesInc | Call (909) 323-1575",
    description: content.contact.subtitle,
    url: "/contact", images: [OG_IMAGE],
  },
  twitter: { card: "summary_large_image", title: "Contact SitesInc | Call (909) 323-1575", description: content.contact.subtitle, images: [OG_IMAGE] },
};

export default function ContactPage() {
  const { contact, footer } = content;
  const origin = content.seo.url;
  const contactPageJsonLd = {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    "@id": `${origin}/contact#webpage`,
    url: `${origin}/contact`,
    name: "Contact SitesInc | Call (909) 323-1575",
    description: contact.subtitle,
    isPartOf: { "@id": `${origin}/#website` },
    about: { "@id": `${origin}/#organization` },
    mainEntity: {
      "@type": "Organization",
      "@id": `${origin}/#organization`,
      name: content.site.name,
      legalName: "SiteSync LLC",
      url: origin,
      email: footer.email,
      telephone: "+1-909-323-1575",
      address: {
        "@type": "PostalAddress",
        streetAddress: footer.address.street,
        addressLocality: footer.address.city,
        addressRegion: footer.address.region,
        postalCode: footer.address.postalCode,
        addressCountry: footer.address.country,
      },
      contactPoint: {
        "@type": "ContactPoint",
        telephone: "+1-909-323-1575",
        email: footer.email,
        contactType: "sales",
        areaServed: "US",
        availableLanguage: ["English"],
      },
    },
  };

  return (
    <SitePage>
      <OrgJsonLd />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(contactPageJsonLd) }}
      />
      <section className="mx-auto max-w-3xl px-6 pt-16 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-300">Contact</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{contact.title}</h1>
        <p className="mx-auto mt-3 max-w-xl text-base text-slate-300">{contact.subtitle}</p>
        <p className="mt-4 text-base text-slate-400">
          Email{" "}
          <a href={`mailto:${footer.email}`} className="font-medium text-brand-300 hover:underline">
            {footer.email}
          </a>
          {" · "}Call{" "}
          <a href={footer.phoneHref} className="font-medium text-brand-300 hover:underline">
            {footer.phone}
          </a>
        </p>
        <address className="mt-2 text-base not-italic text-slate-400">
          {footer.address.street}, {footer.address.city}, {footer.address.region}{" "}
          {footer.address.postalCode}
        </address>
        <p className="mt-2 text-base text-slate-400">
          Worked with us?{" "}
          <a
            href={footer.googleReviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-brand-300 hover:underline"
          >
            Leave us a Google review
          </a>
        </p>
      </section>
      <EmailCapture variant="contact" />
    </SitePage>
  );
}
