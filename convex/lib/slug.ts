/** Shared by the server (which decides) and the forms (which give early feedback). */
export const SLUG_MIN = 3;
export const SLUG_MAX = 40;

const RESERVED = new Set([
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

export type SlugProblem = "invalid" | "reserved";

export function slugProblem(slug: string): SlugProblem | null {
  if (slug.length < SLUG_MIN || slug.length > SLUG_MAX) return "invalid";
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return "invalid";
  return RESERVED.has(slug) ? "reserved" : null;
}

export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, SLUG_MAX)
    .replace(/^-+|-+$/g, "");
}
