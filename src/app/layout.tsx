import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Live Sports AI",
  description: "Ask anything sports-related with live ESPN scores and breaking news.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
