"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";

const PRIVATE_PATH_RE =
  /^\/(?:(?:en|de)\/)?(?:c|s|approve|studio|login|connect|dashboard|register|admin)(?:\/|$)/i;

export function UmamiRecorder({ websiteId }: { websiteId: string }) {
  const pathname = usePathname() || "/";

  if (PRIVATE_PATH_RE.test(pathname)) {
    return null;
  }

  return (
    <Script
      src="/api/sys-rec/recorder.js"
      data-website-id={websiteId}
      data-host-url="/api/sys-rec"
      strategy="lazyOnload"
    />
  );
}
