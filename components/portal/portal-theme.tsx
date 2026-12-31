import type { ReactNode } from "react";
import type { Theme } from "@/convex/lib/categories";
import { themeStyle } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** Everything inside uses the business's look, whatever the visitor's system. */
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
        "portal bg-background text-foreground",
        theme.mode === "dark" ? "dark" : "portal-light",
        className,
      )}
      style={themeStyle(theme)}
    >
      {children}
    </div>
  );
}
