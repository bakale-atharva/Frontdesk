import type { Content } from "./brand";
import type { BookingRules } from "./rules";

/* Time */
export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;
export const DAY_MINUTES = 24 * 60;

/** Index matches `Date.getDay()`: 0 is Sunday. */
export const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

/** Weekdays in the order the editor shows them (Monday first). */
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
export const LOCAL_DATE_TIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;

/* Text lengths */
export const MAX_NAME_LENGTH = 80;
export const MAX_TERM_LENGTH = 30;
export const MAX_SERVICE_DESCRIPTION_LENGTH = 240;
export const MAX_STAFF_TITLE_LENGTH = 80;
export const MAX_STAFF_BIO_LENGTH = 500;
export const MAX_TIME_OFF_REASON_LENGTH = 120;

/* Services */
export const MIN_DURATION_MIN = 5;
export const MAX_DURATION_MIN = 12 * 60;
export const MAX_BUFFER_MIN = 4 * 60;
/** Whole minor units (cents, paise). */
export const MAX_PRICE_MINOR = 100_000_000;

/* Team */
export const MAX_SERVICES_PER_STAFF = 100;

/* Hours and time off */
export const MAX_RANGES_PER_DAY = 8;
export const MAX_TIME_OFF_MS = 366 * DAY_MS;

/* Bookings */
/** The longest a single booking can block a person's time. */
export const MAX_BLOCK_MS = (MAX_DURATION_MIN + MAX_BUFFER_MIN) * MINUTE_MS;
export const MAX_EMAIL_LENGTH = 254;
export const MAX_PHONE_LENGTH = 40;
export const MAX_NOTE_LENGTH = 500;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** 32 random bytes as base64url. */
export const BOOKING_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
/** Days of times sent at once. */
export const SLOT_DAYS = 7;
/** The most days the dashboard schedule loads at once. */
export const MAX_SCHEDULE_DAYS = 7;
/** How far back the overview counts bookings by where they came from. */
export const SOURCE_SPLIT_DAYS = 30;
export const SOURCE_SPLIT_LIMIT = 1000;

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

/* Brand */
export const COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
export const MAX_TAGLINE_LENGTH = 120;
export const MAX_ABOUT_LENGTH = 1000;
export const MAX_ADDRESS_LENGTH = 200;
/** Together they fit in one function call, which can carry 16 MB. */
export const IMAGE_LIMITS = {
  logo: { label: "The logo", maxMb: 1 },
  cover: { label: "The cover", maxMb: 5 },
};
export const EMPTY_CONTENT: Content = {
  tagline: "",
  about: "",
  phone: "",
  email: "",
  address: "",
};

/* Plans */
/** Slug of the paid plan in Clerk Billing. It includes the booking agent. */
export const PRO_PLAN = "pro";
/** Clerk's subscription item statuses, in the order an item goes through them. */
export const SUBSCRIPTION_STATUSES = [
  "incomplete",
  "upcoming",
  "active",
  "past_due",
  "canceled",
  "expired",
  "ended",
  "abandoned",
] as const;
/** The most past and present subscriptions read for one organization. */
export const MAX_ENTITLEMENTS = 50;
export const CLERK_WEBHOOK_PATH = "/clerk-webhook";

/* Booking agent */
/**
 * Free models that call tools, tried in this order. `freeModel` refuses any
 * OpenRouter ID that doesn't end in ":free".
 */
export const OPENROUTER_MODELS = [
  "nvidia/nemotron-3-ultra-550b-a55b:free",
  "z-ai/glm-5.3:free",
  "google/gemma-4-31b-it:free",
];
/**
 * Used when OpenRouter fails or its daily limit runs out. Smaller models here
 * got weekdays wrong when tested, so there is only one.
 */
export const NVIDIA_MODELS = ["nvidia/nemotron-3-ultra-550b-a55b"];
export const NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1";
/** How long a model may take to start answering before the next one is tried. */
export const MODEL_START_MS = 15_000;
/** How long a whole reply may take. */
export const REPLY_MAX_MS = 90_000;
/** After this, a reply that never finished no longer blocks the chat. */
export const REPLY_STALE_MS = 2 * MINUTE_MS;
/** Model requests in one reply. */
export const REPLY_MAX_STEPS = 5;
export const REPLY_MAX_TOKENS = 1000;
/** Earlier messages, tool calls included, sent with each request. */
export const REPLY_CONTEXT_MESSAGES = 40;
export const MAX_CHAT_TEXT_LENGTH = 500;
export const MAX_CHAT_MESSAGES = 30;
export const CHATS_PER_BUSINESS_DAY = 60;
export const CHATS_PER_DAY = 200;
/** OpenRouter's free models allow 20 requests a minute. */
export const CHATS_PER_MINUTE = 8;
/** What models write in place of leaving the person out. */
export const ANYONE_WORDS = ["", "none", "null", "any", "anyone"];
/** The most days one search returns, and how far it looks past them. */
export const AGENT_SEARCH_DAYS = 7;
export const AGENT_LOOKAHEAD_DAYS = 14;
/** Dates written out in the instructions, as small models miscount weekdays. */
export const AGENT_CALENDAR_DAYS = 14;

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
