// src/app/[locale]/layout.tsx
import React from "react";
import Script from "next/script";
import { notFound } from "next/navigation";
import { Metadata, Viewport } from "next";
import { mono, sans, serif } from "../fonts";
import { NextIntlClientProvider } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";

// Import global styles here since we are deleting the old root layout
import "../globals.css";

import { routing, isValidLocale } from "@/i18n/routing";
import { ownerFirstName, ownerFullName } from "@/lib/owner";
import { cn } from "@/lib/utils";
import { ThemeProvider } from "@/components/Theme-Provider";
import { AnalyticsEnhancer } from "@/components/analytics/AnalyticsEnhancer";
import { UmamiRecorder } from "@/components/analytics/UmamiRecorder";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { AppTabBar } from "@/components/site/AppTabBar";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#18181b" },
  ],
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "photography.PhotographyPageSEO",
  });

  const firstName = ownerFirstName;
  const siteTitle = t("siteName", { name: firstName });
  const photographyDomain = process.env.NEXT_PUBLIC_PHOTOGRAPHY_DOMAIN;
  const baseUrl = `https://${photographyDomain}`;

  const canonicalUrl =
    locale === routing.defaultLocale ? baseUrl : `${baseUrl}/${locale}`;

  const languages: Record<string, string> = {};
  routing.locales.forEach((loc) => {
    languages[loc] =
      loc === routing.defaultLocale ? baseUrl : `${baseUrl}/${loc}`;
  });
  // Add x-default for SEO best practices
  languages["x-default"] = languages[routing.defaultLocale];

  return {
    title: {
      template: `%s | ${siteTitle}`,
      default: siteTitle,
    },
    description: t("description"),
    alternates: {
      canonical: canonicalUrl,
      languages: languages,
    },
    openGraph: {
      title: siteTitle,
      description: t("description"),
      url: canonicalUrl,
      siteName: siteTitle,
      type: "website",
      locale: locale,
    },
    appleWebApp: {
      capable: true,
      title: siteTitle,
      statusBarStyle: "black-translucent",
    },
    icons: [
      {
        media: "(prefers-color-scheme: light)",
        url: "/favicon-light.svg",
        href: "/favicon-light.svg",
      },
      {
        media: "(prefers-color-scheme: dark)",
        url: "/favicon-dark.svg",
        href: "/favicon-dark.svg",
      },
      { rel: "apple-touch-icon", url: "/icons/apple-touch-icon.png" },
    ],
  };
}

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;

  // Validate the locale
  if (!isValidLocale(locale)) {
    notFound();
  }

  // Enable static rendering for this locale
  setRequestLocale(locale);

  const messages = await getMessages();
  const fullName = ownerFullName;
  const umamiWebsiteId = process.env.UMAMI_WEBSITE_ID;
  const umamiDomains = (process.env.NEXT_PUBLIC_PHOTOGRAPHY_DOMAIN ?? "")
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .trim();

  return (
    <html lang={locale} suppressHydrationWarning>
      <body
        className={cn(
          "min-h-screen bg-background font-sans antialiased",
          sans.variable,
          serif.variable,
          mono.variable
        )}
      >
        <NextIntlClientProvider locale={locale} messages={messages}>
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
            <AnalyticsEnhancer />
            <div className="relative flex min-h-dvh flex-col bg-background">
              <SiteHeader name={fullName} />
              <main className="flex-1 pt-14">{children}</main>
              <SiteFooter name={fullName} />
              <AppTabBar />
            </div>
            {umamiWebsiteId && (
              <>
                <Script
                  src="/api/sys-client"
                  data-website-id={umamiWebsiteId}
                  data-domains={umamiDomains || undefined}
                  data-performance="true"
                  strategy="afterInteractive"
                />
                <UmamiRecorder websiteId={umamiWebsiteId} />
              </>
            )}
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
