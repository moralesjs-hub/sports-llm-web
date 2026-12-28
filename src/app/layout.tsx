import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  weight: ["500", "600", "700"],
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Blitz — Live Sports AI",
  description:
    "Your chill, always-live sports buddy. Real-time scores, standings, injuries, schedules, rosters, and breaking news across every major league.",
  applicationName: "Blitz",
  keywords: [
    "Blitz",
    "live sports AI",
    "NFL scores",
    "NBA scores",
    "sports standings",
    "injury reports",
  ],
  openGraph: {
    title: "Blitz — Live Sports AI",
    description:
      "Ask about live scores, standings, injury reports, schedules, and matchups across every major league.",
    type: "website",
    siteName: "Blitz",
  },
  twitter: {
    card: "summary",
    title: "Blitz — Live Sports AI",
    description:
      "Your chill, always-live sports buddy with real-time ESPN data.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${jakarta.variable}`}
    >
      <body className="min-h-screen bg-[#0a0a0b] text-[#f4f4f5] antialiased selection:bg-[#22c55e]/25 selection:text-[#f4f4f5]">
        {children}
      </body>
    </html>
  );
}
