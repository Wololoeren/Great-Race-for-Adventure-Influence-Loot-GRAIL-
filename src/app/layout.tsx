import type { Metadata, Viewport } from "next";
import "./globals.css";
import { asset } from "@/lib/assets";

/**
 * Rules that reference files in /public. They live here rather than in
 * globals.css because a stylesheet cannot see the GitHub Pages base path.
 */
const assetStyles = `
@font-face {
  font-family: "Liberation Serif";
  src: url("${asset("/fonts/LiberationSerif-Regular.woff2")}") format("woff2");
  font-weight: normal;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "Liberation Serif";
  src: url("${asset("/fonts/LiberationSerif-Bold.woff2")}") format("woff2");
  font-weight: bold;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "Liberation Serif";
  src: url("${asset("/fonts/LiberationSerif-Italic.woff2")}") format("woff2");
  font-weight: normal;
  font-style: italic;
  font-display: swap;
}
.heroArt {
  background-image: url("${asset("/locations/grail.jpg")}");
}
.rulebook {
  background-image: linear-gradient(rgba(251, 244, 226, 0.55), rgba(251, 244, 226, 0.55)),
    url("${asset("/layout/tausta.webp")}");
}
`;

export const metadata: Metadata = {
  title: "GRAIL — Great Race for Adventure, Influence & Loot",
  description:
    "A fast adventure mode for 2–6 players of Heroes of Might & Magic III: The Board Game, with the adventure deck on a phone or tablet.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#14110c",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" href={asset("/layout/random.webp")} type="image/webp" />
        {/* Cinzel for titles; everything falls back to Liberation Serif offline. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- app router: the root layout is every page */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Cinzel+Decorative:wght@700;900&family=Cinzel:wght@500;700&display=swap"
        />
        <style dangerouslySetInnerHTML={{ __html: assetStyles }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
