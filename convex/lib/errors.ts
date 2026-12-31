import { ConvexError } from "convex/values";

export type AppErrorCode =
  | "unauthenticated"
  | "no_organization"
  | "admin_only"
  | "no_business"
  | "already_exists"
  | "slug_taken"
  | "invalid_input"
  | "not_found"
  | "slot_taken"
  | "chat_unavailable"
  | "rate_limited";

/** An expected failure whose message is safe to show to the user. */
export function appError(code: AppErrorCode, message: string) {
  return new ConvexError({ code, message });
}
