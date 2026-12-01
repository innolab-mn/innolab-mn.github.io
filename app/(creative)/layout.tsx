import type { ReactNode } from "react";
import { Inter } from "next/font/google";
import { themeBootstrap } from "@/lib/theme";
import GoogleAnalytics from "@/app/googleAnalytics";
import "@/app/globals.css";
import "@/app/_components/landing.css";
import "@/app/_components/interface.css";
import "@/app/_components/shop.css";
import "@/app/_components/xmas-tree.css";

// Compact layout for creative order pages: logo and "About us" only, no site navigation or footer.
const body = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-landing-body", display: "swap" });

export default function CreativeLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="mn" suppressHydrationWarning className={body.variable} style={{ "--font-landing-display": "var(--font-landing-body)" } as React.CSSProperties}>
      <head><script dangerouslySetInnerHTML={{ __html: themeBootstrap }} /></head>
      <body className="xt-body">
        {children}
        <GoogleAnalytics />
      </body>
    </html>
  );
}
