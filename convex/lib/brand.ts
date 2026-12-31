import { v, type Infer } from "convex/values";
import type { Theme } from "./categories";
import {
  COLOR_PATTERN,
  EMAIL_PATTERN,
  IMAGE_LIMITS,
  MAX_ABOUT_LENGTH,
  MAX_ADDRESS_LENGTH,
  MAX_EMAIL_LENGTH,
  MAX_PHONE_LENGTH,
  MAX_TAGLINE_LENGTH,
} from "./constants";
import { appError } from "./errors";

/** The business's own words on its page. Every field may be empty. */
export const contentValidator = v.object({
  tagline: v.string(),
  about: v.string(),
  phone: v.string(),
  email: v.string(),
  address: v.string(),
});

export type Content = Infer<typeof contentValidator>;

/**
 * Font, corners and mode come from fixed lists, so colors are the only free
 * text in a theme. Nothing but #rrggbb may reach the page's styles.
 */
export function cleanTheme(theme: Theme): Theme {
  if (!COLOR_PATTERN.test(theme.brand) || !COLOR_PATTERN.test(theme.accent)) {
    throw appError("invalid_input", "Enter colors like #1f6feb.");
  }
  return {
    ...theme,
    brand: theme.brand.toLowerCase(),
    accent: theme.accent.toLowerCase(),
  };
}

export function cleanContent(input: Content): Content {
  const line = (value: string) => value.trim().replace(/\s+/g, " ");
  const content = {
    tagline: line(input.tagline),
    about: input.about.trim(),
    phone: line(input.phone),
    email: input.email.trim(),
    address: input.address.trim(),
  };
  if (content.email !== "" && !EMAIL_PATTERN.test(content.email)) {
    throw appError("invalid_input", "Enter a valid contact email.");
  }
  const limits = [
    ["Tagline", content.tagline, MAX_TAGLINE_LENGTH],
    ["About", content.about, MAX_ABOUT_LENGTH],
    ["Phone", content.phone, MAX_PHONE_LENGTH],
    ["Email", content.email, MAX_EMAIL_LENGTH],
    ["Address", content.address, MAX_ADDRESS_LENGTH],
  ] as const;
  for (const [label, value, max] of limits) {
    if (value.length > max) {
      throw appError(
        "invalid_input",
        `${label} can be up to ${max} characters.`,
      );
    }
  }
  return content;
}

/** Reads the file itself: a browser's claim about its type can't be trusted. */
function imageType(bytes: Uint8Array): string | null {
  const startsWith = (signature: number[], offset = 0) =>
    signature.every((byte, index) => bytes[offset + index] === byte);
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }
  if (startsWith([0xff, 0xd8, 0xff])) return "image/jpeg";
  // "RIFF", four bytes of length, then "WEBP".
  if (
    startsWith([0x52, 0x49, 0x46, 0x46]) &&
    startsWith([0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return "image/webp";
  }
  return null;
}

/** The checked image, ready to store with its real type. */
export function imageBlob(
  kind: keyof typeof IMAGE_LIMITS,
  file: ArrayBuffer,
): Blob {
  const { label, maxMb } = IMAGE_LIMITS[kind];
  if (file.byteLength > maxMb * 1024 * 1024) {
    throw appError("invalid_input", `${label} can be up to ${maxMb} MB.`);
  }
  const type = imageType(new Uint8Array(file));
  if (type === null) {
    throw appError("invalid_input", `${label} must be a PNG, JPEG or WebP.`);
  }
  return new Blob([file], { type });
}
