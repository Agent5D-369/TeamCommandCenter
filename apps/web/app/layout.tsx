import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Inter } from "next/font/google";
import { getPublicRuntimeConfig } from "@operator-inbox/config";
import { getSessionFromCookies } from "@/lib/auth";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

const runtime = getPublicRuntimeConfig();

export const metadata: Metadata = {
  title: `${runtime.appName} | ${runtime.phaseLabel}`,
  description:
    "Governed execution-capture system scaffold for QuickLaunch Team Command Center."
};

export default async function RootLayout({
  children
}: Readonly<{
  children: ReactNode;
}>) {
  const session = await getSessionFromCookies();

  return (
    <html lang="en">
      <body className={inter.className}>
        <div className="border-b border-stone-200 bg-amber-50 px-4 py-3 text-sm text-stone-800">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div>
              <strong>AI proposes, humans approve.</strong> Approval-first automation is required.
              <span className="ml-2 font-medium">No automatic sending in v1.</span>
            </div>
            <div className="flex flex-wrap gap-3">
              {session ? (
                <>
                  <span>{session.fullName}</span>
                  <span>{session.tenantSlug}</span>
                  <form action="/api/auth/logout" method="post">
                    <button className="font-medium text-emerald-800" type="submit">
                      Sign out
                    </button>
                  </form>
                </>
              ) : (
                <Link className="font-medium text-emerald-800" href="/login">
                  Sign in
                </Link>
              )}
            </div>
          </div>
        </div>
        {children}
      </body>
    </html>
  );
}
