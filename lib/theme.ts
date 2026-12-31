import type { CSSProperties } from "react";
import type { Theme } from "@/convex/lib/categories";
import { readableText } from "@/lib/color";
import { THEME_FONT, THEME_RADIUS, THEME_SURFACE } from "@/lib/constants";

/**
 * A business's theme as the same tokens the rest of the app uses, scoped to
 * one element. Every value comes from a fixed list or a checked #rrggbb color.
 */
export function themeStyle(theme: Theme): CSSProperties {
  const { background, card, text } = THEME_SURFACE[theme.mode];
  const mix = (percent: number) =>
    `color-mix(in srgb, ${text} ${percent}%, transparent)`;
  const tokens = {
    "--background": background,
    "--foreground": text,
    "--card": card,
    "--card-foreground": text,
    "--primary": theme.brand,
    "--primary-foreground": readableText(theme.brand),
    "--accent": theme.accent,
    "--accent-foreground": readableText(theme.accent),
    "--secondary": mix(8),
    "--secondary-foreground": text,
    "--muted": mix(6),
    "--muted-foreground": `color-mix(in srgb, ${text} 72%, ${card})`,
    "--border": mix(14),
    "--border-strong": mix(30),
    "--input": mix(24),
    "--ring": mix(60),
    "--destructive": theme.mode === "dark" ? "#ff8a80" : "#b3261e",
    "--radius": THEME_RADIUS[theme.radius],
  };
  return {
    ...tokens,
    colorScheme: theme.mode,
    fontFamily: THEME_FONT[theme.font],
  };
}
