import type { ReactNode } from "react";
import type { Theme } from "@/convex/lib/categories";
import { themeStyle } from "@/lib/theme";
import { cn } from "@/lib/utils";

/**
 * Everything inside uses the business's look, whatever the visitor's system.
 * Layouts inside follow this element's width (`@2xl:`), not the window's, so
 * the dashboard can show the same components in a narrow preview.
 */
export function PortalTheme({
  theme,
  className,
  children,
}: {
  theme: Theme;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "portal @container bg-background text-foreground",
        theme.mode === "dark" ? "dark" : "portal-light",
        className,
      )}
      style={themeStyle(theme)}
    >
      {children}
    </div>
  );
}
