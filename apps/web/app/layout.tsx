import type { ReactNode } from "react";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { getPublicRuntimeConfig } from "@operator-inbox/config";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

const runtime = getPublicRuntimeConfig();

export const metadata: Metadata = {
  title: `${runtime.appName} | ${runtime.phaseLabel}`,
  description:
    "Governed execution-capture system scaffold for QuickLaunch Team Command Center."
};

export default function RootLayout({
  children
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>{children}</body>
    </html>
  );
}
