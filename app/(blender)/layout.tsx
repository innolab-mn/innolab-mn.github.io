import type { ReactNode } from "react";
import { Inter } from "next/font/google";
import GoogleAnalytics from "@/app/googleAnalytics";
import { themeBootstrap } from "@/lib/theme";
import "./blender.css";

const body = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-blender",
  display: "swap",
});

// Blender хичээл сайтын үндсэн цэс, хөлгүй, өөрийн гэсэн layout-тай.
export default function BlenderLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="mn" suppressHydrationWarning className={body.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body>
        {children}
        <GoogleAnalytics />
      </body>
    </html>
  );
}
