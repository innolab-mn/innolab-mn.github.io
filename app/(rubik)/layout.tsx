import type { ReactNode } from "react";
import { Inter } from "next/font/google";
import { themeBootstrap } from "@/lib/theme";
import GoogleAnalytics from "@/app/googleAnalytics";
import "@/app/globals.css";
import "@/app/_components/rubik-cube.css";

// Compact layout for the Rubik's cube reference: no site navigation or footer, so more cases fit on one screen.
const body = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-rubik-body", display: "swap" });

export default function RubikLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="mn" suppressHydrationWarning className={body.variable}>
      <head><script dangerouslySetInnerHTML={{ __html: themeBootstrap }} /></head>
      <body className="rc-body">
        {children}
        <GoogleAnalytics />
      </body>
    </html>
  );
}
