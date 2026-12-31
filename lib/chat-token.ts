import { createBookingToken } from "@/lib/booking-token";
import { CHAT_STORAGE_PREFIX } from "@/lib/constants";

/**
 * The secret that opens this tab's chat. A reload keeps the chat, and closing
 * the tab ends it. Empty while rendering on the server.
 */
export function loadChatToken(slug: string): string {
  if (typeof window === "undefined") return "";
  const token = createBookingToken();
  try {
    const key = CHAT_STORAGE_PREFIX + slug;
    const saved = sessionStorage.getItem(key);
    if (saved) return saved;
    sessionStorage.setItem(key, token);
  } catch {
    // Storage is blocked: the chat works until the page is reloaded.
  }
  return token;
}

/** The next visit starts a new chat. */
export function forgetChatToken(slug: string) {
  try {
    sessionStorage.removeItem(CHAT_STORAGE_PREFIX + slug);
  } catch {
    // Nothing was saved.
  }
}
