export type UmamiEventData = Record<string, string | number | boolean>;

declare global {
  interface Window {
    umami?: {
      track: (eventName: string, eventData?: UmamiEventData) => void;
      identify: (data: UmamiEventData) => void;
    };
  }
}

export function trackUmamiEvent(eventName: string, eventData?: UmamiEventData): void {
  if (typeof window === "undefined") return;
  try {
    if (typeof window.umami?.track === "function") {
      if (eventData) window.umami.track(eventName, eventData);
      else window.umami.track(eventName);
    }
  } catch {
    // Analytics must never break UX
  }
}

export function identifyUmamiSession(data: UmamiEventData): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (typeof window.umami?.identify === "function") {
      window.umami.identify(data);
      return true;
    }
  } catch {
    // Ignore analytics errors
  }
  return false;
}
