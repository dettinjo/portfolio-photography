"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useLocale } from "next-intl";
import { useTheme } from "next-themes";
import { identifyUmamiSession, trackUmamiEvent } from "@/lib/umami";

const SCROLL_THRESHOLDS = [25, 50, 75, 100] as const;
const ENGAGED_THRESHOLDS = [10, 30, 60, 180] as const;
const DOWNLOAD_EXT_RE = /\.(pdf|zip|vcf|ics|jpe?g|png)$/i;

function getDeviceType(): "mobile" | "tablet" | "desktop" {
  const width = window.innerWidth;
  if (width < 768) return "mobile";
  if (width < 1024) return "tablet";
  return "desktop";
}

function getThemeMode(resolvedTheme: string | undefined): "light" | "dark" {
  if (resolvedTheme === "dark" || resolvedTheme === "light") return resolvedTheme;
  if (
    document.documentElement.classList.contains("dark") ||
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}

export function AnalyticsEnhancer() {
  const pathname = usePathname() || "/";
  const locale = useLocale();
  const { resolvedTheme } = useTheme();

  const localeRef = useRef(locale);
  const resolvedThemeRef = useRef(resolvedTheme);
  localeRef.current = locale;
  resolvedThemeRef.current = resolvedTheme;

  const identifiedRef = useRef(false);

  // Wait for window.umami to load and identify once per page load.
  useEffect(() => {
    let attempts = 0;

    const tryIdentify = (): boolean => {
      if (!window.umami) return false;

      if (!identifiedRef.current) {
        const identified = identifyUmamiSession({
          locale: localeRef.current,
          theme: getThemeMode(resolvedThemeRef.current),
          device: getDeviceType(),
          lang: navigator.language || "",
        });
        if (identified) {
          identifiedRef.current = true;
        }
      }

      return identifiedRef.current;
    };

    if (tryIdentify()) return;

    const timer = window.setInterval(() => {
      attempts += 1;
      if (tryIdentify() || attempts >= 40) {
        window.clearInterval(timer);
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, []);

  // Document click delegation for outbound links, downloads, mailto:, tel:
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;

      const rawHref = anchor.getAttribute("href")?.trim() ?? "";
      if (!rawHref) return;

      if (rawHref.startsWith("mailto:")) {
        trackUmamiEvent("mailto_click");
        return;
      }

      if (rawHref.startsWith("tel:")) {
        trackUmamiEvent("tel_click");
        return;
      }

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (anchor.hasAttribute("download") || DOWNLOAD_EXT_RE.test(url.pathname)) {
        const downloadAttr = anchor.getAttribute("download")?.trim();
        const pathSegment = url.pathname.split("/").filter(Boolean).pop() || url.pathname;
        const file = (downloadAttr || pathSegment).slice(0, 120);
        const extMatch = file.match(/\.([a-z0-9]+)$/i) ?? url.pathname.match(/\.([a-z0-9]+)$/i);
        const ext = extMatch ? extMatch[1].toLowerCase() : "";
        trackUmamiEvent("download", { file, ext });
      }

      if (
        (url.protocol === "http:" || url.protocol === "https:") &&
        url.host !== window.location.host
      ) {
        const text = (anchor.textContent || anchor.getAttribute("aria-label") || "")
          .trim()
          .replace(/\s+/g, " ")
          .slice(0, 60);
        trackUmamiEvent("outbound_link", {
          url: url.href,
          host: url.host,
          text,
        });
      }
    };

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  // Scroll depth tracking (25, 50, 75, 100) per page view
  useEffect(() => {
    const seen = new Set<number>();
    let rafId: number | null = null;

    const evaluateScroll = () => {
      rafId = null;
      const docEl = document.documentElement;
      const scrollable = docEl.scrollHeight - window.innerHeight;
      if (scrollable <= 0) return;

      const pct =
        window.scrollY + window.innerHeight >= docEl.scrollHeight - 2
          ? 100
          : Math.min(100, Math.round((window.scrollY / scrollable) * 100));

      for (const threshold of SCROLL_THRESHOLDS) {
        if (pct >= threshold && !seen.has(threshold)) {
          seen.add(threshold);
          trackUmamiEvent("scroll_depth", { depth: threshold, path: pathname });
        }
      }
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(evaluateScroll);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [pathname]);

  // Section views (main > [id], section[id]) and package views ([data-umami-package])
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;

    const seenSections = new Set<string>();
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || entry.intersectionRatio < 0.5) continue;
          const id = entry.target.id;
          if (!id || seenSections.has(id)) continue;
          seenSections.add(id);
          trackUmamiEvent("section_view", { section: id });
          sectionObserver.unobserve(entry.target);
        }
      },
      { threshold: 0.5 },
    );

    const sections = document.querySelectorAll("main > [id], section[id]");
    sections.forEach((el) => sectionObserver.observe(el));

    const seenPackages = new Set<string>();
    const packageObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || entry.intersectionRatio < 0.5) continue;
          const pkg = entry.target.getAttribute("data-umami-package");
          if (!pkg || seenPackages.has(pkg)) continue;
          seenPackages.add(pkg);
          trackUmamiEvent("package_viewed", { package: pkg });
          packageObserver.unobserve(entry.target);
        }
      },
      { threshold: 0.5 },
    );

    const packages = document.querySelectorAll("[data-umami-package]");
    packages.forEach((el) => packageObserver.observe(el));

    return () => {
      sectionObserver.disconnect();
      packageObserver.disconnect();
    };
  }, [pathname]);

  // Engaged time (10, 30, 60, 180 seconds visible) per page view
  useEffect(() => {
    let elapsed = 0;
    const fired = new Set<number>();

    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      elapsed += 1;
      for (const threshold of ENGAGED_THRESHOLDS) {
        if (elapsed >= threshold && !fired.has(threshold)) {
          fired.add(threshold);
          trackUmamiEvent("engaged_time", { seconds: threshold, path: pathname });
        }
      }
      if (fired.size === ENGAGED_THRESHOLDS.length) {
        window.clearInterval(timer);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [pathname]);

  return null;
}
