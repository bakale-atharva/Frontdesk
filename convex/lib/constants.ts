import type { BookingRules } from "./rules";

/* Time */
export const DAY_MINUTES = 24 * 60;

/* Text lengths */
export const MAX_NAME_LENGTH = 80;
export const MAX_TERM_LENGTH = 30;

/* Booking rules */
export const DEFAULT_RULES: BookingRules = {
  slotStepMin: 15,
  minNoticeMin: 120,
  maxAdvanceDays: 60,
  changeCutoffMin: 120,
};
export const SLOT_STEPS: readonly number[] = [5, 10, 15, 20, 30, 60];
export const MAX_NOTICE_MIN = 14 * DAY_MINUTES;
export const MAX_ADVANCE_DAYS = 365;

/* Web addresses */
export const SLUG_MIN = 3;
export const SLUG_MAX = 40;
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  "about",
  "admin",
  "api",
  "app",
  "billing",
  "book",
  "booking",
  "bookings",
  "dashboard",
  "demo",
  "frontdesk",
  "help",
  "login",
  "new",
  "null",
  "onboarding",
  "pricing",
  "settings",
  "sign-in",
  "sign-up",
  "support",
  "undefined",
  "www",
]);

/* Locale */
export const CURRENCIES: readonly string[] = [
  "AED", "AUD", "BRL", "CAD", "CHF", "CNY", "CZK", "DKK", "EUR", "GBP",
  "HKD", "IDR", "ILS", "INR", "JPY", "KES", "KRW", "MXN", "MYR", "NGN",
  "NOK", "NZD", "PHP", "PLN", "SAR", "SEK", "SGD", "THB", "TRY", "USD",
  "VND", "ZAR",
];
