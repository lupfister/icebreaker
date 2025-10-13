// layout: Top-level Next.js layout applying global styles and font/meta setup.
import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "WebGL Low-Poly Shatter",
  description: "Low-poly shatter effect demo",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Reddit+Sans:ital,wght@0,200..900;1,200..900&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}

