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
        <SitesincTicker />
        <HideOnClientSite>
          <SitewideEmailCapture />
          <GiveawaySignupTab />
        </HideOnClientSite>
        {children}
        <HideOnClientSite>
          <EngagementWidget />
          <AuditTab />
        </HideOnClientSite>
        <StagingBanner />
        <Analytics measurementId={GA_MEASUREMENT_ID} allowedHosts={GA_HOSTS} />
      </body>
    </html>
  );
}
