import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { MotionRoot } from "@/components/motion-root";
import { SITE } from "@/lib/links";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const instrument = Instrument_Serif({ variable: "--font-instrument", subsets: ["latin"], weight: "400" });

const title = "LeetCode Hints: a coach that remembers how you get stuck";
const description = "A free Chrome extension for LeetCode. It gives you one hint at a time, checks your own code, and warns you before a mistake you keep making.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: title, template: "%s: LeetCode Hints" },
  description,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: "LeetCode Hints", title, description },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = { themeColor: "#090a0d", colorScheme: "dark" };

// Runs before the first paint, so tall scroll scenes never appear for people who asked for less motion.
const allowMotion = `matchMedia("(prefers-reduced-motion: reduce)").matches||document.documentElement.classList.add("motion")`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable} ${instrument.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: allowMotion }} />
        <noscript>
          <style>{`[data-reveal],[data-reveal] *{opacity:1!important;transform:none!important}`}</style>
        </noscript>
      </head>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-fg focus:px-4 focus:py-2 focus:text-ground">
          Skip to content
        </a>
        <MotionRoot>{children}</MotionRoot>
      </body>
    </html>
  );
}
