import { RESERVED_SLUGS, SLUG_MAX, SLUG_MIN } from "./constants";

export type SlugProblem = "invalid" | "reserved";

/** Shared by the server (which decides) and the forms (which give early feedback). */
export function slugProblem(slug: string): SlugProblem | null {
  if (slug.length < SLUG_MIN || slug.length > SLUG_MAX) return "invalid";
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return "invalid";
  return RESERVED_SLUGS.has(slug) ? "reserved" : null;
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
