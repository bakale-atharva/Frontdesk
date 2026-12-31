import {
  CalendarClock,
  CalendarDays,
  CreditCard,
  LayoutDashboard,
  Palette,
  Scissors,
  Settings,
  Users,
} from "lucide-react";
import type { Doc } from "@/convex/_generated/dataModel";
import { CATEGORY_PRESETS } from "@/convex/lib/categories";
import { DAY_MINUTES, IMAGE_LIMITS, SLOT_STEPS } from "@/convex/lib/constants";
import { formatMinutes } from "@/lib/format";

export const MOBILE_QUERY = "(max-width: 767px)";

export const NAVIGATION = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/schedule", label: "Schedule", icon: CalendarDays },
  { href: "/dashboard/services", label: "Services", icon: Scissors },
  { href: "/dashboard/team", label: "Team", icon: Users },
  {
    href: "/dashboard/availability",
    label: "Availability",
    icon: CalendarClock,
  },
  { href: "/dashboard/brand", label: "Brand", icon: Palette },
  { href: "/dashboard/billing", label: "Billing", icon: CreditCard },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
] as const;

/* Onboarding */
export const SETUP_QUESTIONS = [
  {
    title: "What kind of business is it?",
    text: "Your words, services and look start from the answer.",
  },
  {
    title: "What's it called?",
    text: "You get a web address to share, checked as you type.",
  },
  {
    title: "Where do you work?",
    text: "Sets the timezone and currency for every booking.",
  },
];

export const SLUG_PROBLEMS = {
  invalid: "Use 3 to 40 lowercase letters, numbers and single hyphens.",
  reserved: "That web address is reserved.",
  taken: "That web address is already taken.",
};

/* Settings */
export const TERM_FIELDS = [
  { key: "staff", label: "One person" },
  { key: "staffPlural", label: "Several people" },
  { key: "booking", label: "One visit" },
  { key: "bookingPlural", label: "Several visits" },
] as const;

const NOTICE_OPTIONS = [0, 60, 120, 240, 720, 1440, 2880, 10080];

export const RULE_FIELDS = [
  {
    key: "slotStepMin",
    label: "Start times every",
    description: "How far apart the times customers can pick are.",
    options: SLOT_STEPS,
    format: formatMinutes,
  },
  {
    key: "minNoticeMin",
    label: "Minimum notice",
    description: "The shortest time between booking and the visit.",
    options: NOTICE_OPTIONS,
    format: formatMinutes,
  },
  {
    key: "maxAdvanceDays",
    label: "Book ahead",
    description: "How far into the future customers can book.",
    options: [7, 14, 30, 60, 90, 180, 365],
    format: (days: number) => `${days} days`,
  },
  {
    key: "changeCutoffMin",
    label: "Cancel or reschedule until",
    description: "How long before the visit customers can still change it.",
    options: NOTICE_OPTIONS,
    format: (value: number) =>
      value === 0 ? "The start time" : `${formatMinutes(value)} before`,
  },
] as const;

/* Working hours */
/** Every quarter hour from 00:00 to 24:00, in minutes. */
export const QUARTER_HOURS = Array.from(
  { length: DAY_MINUTES / 15 + 1 },
  (_, index) => index * 15,
);
export const STANDARD_DAY = { startMin: 9 * 60, endMin: 17 * 60 };

/* Schedule and booking page previews */
export const SCHEDULE_HOUR_REM = 4.5;
/** Narrower than this, the dashboard's schedule scrolls sideways. */
export const SCHEDULE_COLUMN_REM = 9;

export const THEME_RADIUS: Record<Doc<"businesses">["theme"]["radius"], string> =
  {
    none: "0px",
    soft: "10px",
    round: "22px",
  };

export const THEME_FONT: Record<Doc<"businesses">["theme"]["font"], string> = {
  sans: "var(--font-geist-sans)",
  serif: "var(--font-lora), Georgia, serif",
  rounded: "var(--font-nunito), ui-rounded, var(--font-geist-sans)",
};

export const THEME_SURFACE: Record<
  Doc<"businesses">["theme"]["mode"],
  { background: string; card: string; text: string }
> = {
  light: { background: "#f7f7f5", card: "#ffffff", text: "#1b1b1b" },
  dark: { background: "#121110", card: "#1c1a18", text: "#f4f2ee" },
};

/** Each kind of business starts from one of these. Any business can use any. */
export const THEME_PRESETS = [
  { name: "Rosewood", theme: CATEGORY_PRESETS.salon.theme },
  { name: "Amber", theme: CATEGORY_PRESETS.barbershop.theme },
  { name: "Lagoon", theme: CATEGORY_PRESETS.dentist.theme },
  { name: "Indigo", theme: CATEGORY_PRESETS.tech_support.theme },
  { name: "Pine", theme: CATEGORY_PRESETS.consultancy.theme },
  { name: "Graphite", theme: CATEGORY_PRESETS.other.theme },
];

export const THEME_OPTIONS = {
  mode: [
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
  ],
  font: [
    { value: "sans", label: "Clean" },
    { value: "serif", label: "Classic" },
    { value: "rounded", label: "Friendly" },
  ],
  radius: [
    { value: "none", label: "Square" },
    { value: "soft", label: "Soft" },
    { value: "round", label: "Round" },
  ],
} as const;

export const IMAGE_TYPES = "image/png,image/jpeg,image/webp";
export const IMAGE_FIELDS = [
  {
    kind: "logo",
    label: "Logo",
    hint: `Square works best. PNG, JPEG or WebP, up to ${IMAGE_LIMITS.logo.maxMb} MB.`,
  },
  {
    kind: "cover",
    label: "Cover photo",
    hint: `Wide works best. PNG, JPEG or WebP, up to ${IMAGE_LIMITS.cover.maxMb} MB.`,
  },
] as const;

/** Pixels on each side of the downloaded QR code. */
export const QR_SIZE = 1200;

/** Times shown on the booking page refresh this often as notice runs out. */
export const CLOCK_STEP_MS = 60_000;

/** Shown where the booking page preview is only a picture. */
export const EXAMPLE_TIMES = [
  { startMin: 570, taken: false },
  { startMin: 600, taken: true },
  { startMin: 630, taken: false },
  { startMin: 660, taken: false },
  { startMin: 690, taken: true },
  { startMin: 720, taken: false },
];

/** The schedule beside the sign-in form. */
export const EXAMPLE_SCHEDULE = [
  { id: "a", staff: 0, startMin: 540, durationMin: 60, title: "Check-up" },
  { id: "b", staff: 1, startMin: 570, durationMin: 90, title: "Skin fade" },
  { id: "c", staff: 0, startMin: 660, durationMin: 60, title: "Intro call" },
  { id: "d", staff: 1, startMin: 720, durationMin: 60, title: "Blow-dry", fresh: true },
  { id: "e", staff: 0, startMin: 780, durationMin: 60, title: "Workshop" },
];

/* Customer's booking page. `{booking}` is the business's own word. */
export const BOOKING_HEADINGS: Record<Doc<"bookings">["status"], string> = {
  confirmed: "Your {booking} is booked",
  cancelled: "Your {booking} is cancelled",
  completed: "Thanks for your visit",
  no_show: "Your {booking} was missed",
};

/* Booking agent chat */
/** Session storage: one chat per browser tab and business. */
export const CHAT_STORAGE_PREFIX = "frontdesk-chat:";
/** Messages loaded at a time. The agent's searches count as messages too. */
export const CHAT_PAGE_SIZE = 100;
/** Tell the customer how many messages are left from here on. */
export const CHAT_LOW_MESSAGES = 5;

export const CHAT_EXAMPLES = ["What can I book?", "When are you open?"];
export const CHAT_PROBLEMS = {
  limit:
    "The chat has reached its limit for now. You can still book with “Pick a time”.",
  failed:
    "Sorry, I couldn't answer that. Try again, or book with “Pick a time”.",
};

/* Bookings in the dashboard */
export const STATUS_LABELS: Record<Doc<"bookings">["status"], string> = {
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  completed: "Completed",
  no_show: "No-show",
};

export const SOURCE_LABELS: Record<Doc<"bookings">["source"], string> = {
  portal: "Booking page",
  agent: "Booking agent",
};

export const SCHEDULE_VIEWS = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
] as const;

/* Landing page demo */
export const DEMO_OFFERED_TIMES = [630, 660, 690, 720, 750, 780];
export const DEMO_ARRIVAL_MS = 2200;
