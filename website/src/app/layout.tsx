import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Barlow_Semi_Condensed, Hind } from "next/font/google";

import { MotionRoot } from "@/components/animations/MotionRoot";
import { site } from "@/config/site";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

import "./globals.css";

const display = Barlow_Condensed({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-barlow-condensed", display: "swap" });
const data = Barlow_Semi_Condensed({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-barlow-semi", display: "swap" });
const body = Hind({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-hind", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: "Wrenchly: garage management for two-wheeler workshops in India",
    template: "%s · Wrenchly",
  },
  description: site.description,
  applicationName: "Wrenchly",
  keywords: ["garage management app", "two-wheeler garage software", "bike service job card", "garage billing app India", "motorcycle workshop software"],
  openGraph: {
    type: "website",
    siteName: "Wrenchly",
    title: "Wrenchly: the smarter way to run your garage",
    description: site.description,
    url: "/",
    locale: "en_IN",
  },
  twitter: { card: "summary_large_image", title: "Wrenchly: the smarter way to run your garage", description: site.description },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef0ec" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1519" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" suppressHydrationWarning className={`${display.variable} ${data.variable} ${body.variable}`}>
      <head>
        {/* Applies the saved Light/Dark choice before first paint (no flash). "System" leaves CSS media queries in charge. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-bg font-sans text-ink antialiased">
        <a
          href="#main"
          className="sr-only z-[100] rounded-md bg-teal px-4 py-3 font-semibold text-on-teal focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to content
        </a>
        <MotionRoot>{children}</MotionRoot>
      </body>
    </html>
  );
}
