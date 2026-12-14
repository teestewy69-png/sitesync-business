import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import content from "@/content.json";
import Analytics from "@/components/Analytics";
import StagingBanner from "@/components/StagingBanner";
import SitesincTicker from "@/components/SitesincTicker";
import EngagementWidget from "@/components/EngagementWidget";
import AuditTab from "@/components/AuditTab";
import SitewideEmailCapture from "@/components/SitewideEmailCapture";
import GiveawaySignupTab from "@/components/GiveawaySignupTab";
import HideOnClientSite from "@/components/HideOnClientSite";
import {
  isStagingEnv,
  publicAnalyticsHosts,
  publicAnalyticsMeasurementId,
} from "@/lib/site-env";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const GA_MEASUREMENT_ID = publicAnalyticsMeasurementId();
const GA_HOSTS = publicAnalyticsHosts();
const { seo } = content;

export const metadata: Metadata = {
  title: seo.title,
  description: seo.description,
  metadataBase: new URL(seo.url),
  // No canonical here either: a root canonical is inherited by every page
  // without its own, pointing them all at the homepage. Each public page
  // declares its self-referencing canonical.
  // No title/description/url here on purpose: root metadata is inherited by
  // every page that does not override it, so homepage values here made every
  // non-home page serve the homepage OG/Twitter card. Each page declares its
  // own title/description (homepage included, in app/page.tsx); the root only
  // carries the shared card type, site name, locale and image.
  openGraph: {
    siteName: seo.siteName,
    type: "website",
    locale: seo.locale,
    images: [{ url: seo.image }],
  },
  twitter: {
    card: "summary_large_image",
    images: [seo.image],
  },
  // Declared here (favicon lives in public/, not app/) so client previews can replace both icons.
  icons: {
    icon: [{ url: "/favicon.ico", sizes: "any" }, { url: "/logo.png", type: "image/png" }],
  },
  ...(isStagingEnv()
    ? { robots: { index: false, follow: false, nocache: true } }
    : { robots: { index: true, follow: true } }),
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-canvas text-slate-200">
        {/* Stationary giveaway ticker — site-wide on SitesInc's own pages,
            hidden on client sites by HideOnClientSite (Tony, 2026-11-27). */}
        <SitesincTicker />
        {/* Standalone email capture visible on every public page, outside
            the widget (Tony, 2026-12-11 corrected spec). HideOnClientSite
            keeps it off /app, client previews, and client domains. */}
        <HideOnClientSite>
          <SitewideEmailCapture />
          <GiveawaySignupTab />
        </HideOnClientSite>
        {children}
        {/* Email+phone engagement widget on every public page; its own
            email capture stays inside the widget for visitors who click
            it, alongside the standalone capture above. */}
        <HideOnClientSite>
          <EngagementWidget />
          {/* Exactly one free-audit tab per page (Tony, 2026-12-11). */}
          <AuditTab />
        </HideOnClientSite>
        <StagingBanner />
        <Analytics measurementId={GA_MEASUREMENT_ID} allowedHosts={GA_HOSTS} />
      </body>
    </html>
  );
}
