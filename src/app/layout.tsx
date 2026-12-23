import type { Metadata, Viewport } from "next";
import { Grandstander, Londrina_Solid } from "next/font/google";
import "./globals.css";

const display = Londrina_Solid({
  variable: "--font-display",
  weight: ["400", "900"],
  subsets: ["latin"],
});

const lettering = Grandstander({
  variable: "--font-lettering",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "The Sundered Orb",
  description:
    "An interactive globe of a patchwork planet: 41 clashing regions to spin, search and explore.",
};

export const viewport: Viewport = { themeColor: "#0e253c" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${lettering.variable}`}>
      <body>{children}</body>
    </html>
  );
}
