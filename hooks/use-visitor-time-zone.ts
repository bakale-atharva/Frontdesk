import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

function visitorTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** The visitor's timezone, or `fallback` until the browser takes over. */
export function useVisitorTimeZone(fallback = "UTC"): string {
  return useSyncExternalStore(subscribe, visitorTimeZone, () => fallback);
}
