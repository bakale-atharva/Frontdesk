"use client";

import { useState } from "react";
import {
  CATEGORIES,
  CATEGORY_PRESETS,
  type Category,
  type Theme,
} from "@/convex/lib/categories";
import { readableText } from "@/lib/color";
import { cn } from "@/lib/utils";

const RADIUS: Record<Theme["radius"], string> = {
  none: "0px",
  soft: "10px",
  round: "22px",
};

const FONT: Record<Theme["font"], string> = {
  sans: "var(--font-geist-sans)",
  serif: "Georgia, 'Times New Roman', serif",
  rounded: "ui-rounded, 'Arial Rounded MT Bold', var(--font-geist-sans)",
};

const EXAMPLES: Record<Category, string> = {
  salon: "Maison Odile",
  barbershop: "Fade Theory",
  dentist: "Bright Smile",
  tech_support: "Plugged In",
  consultancy: "Hartwell & Co",
  other: "Studio Nine",
};

const TIMES = ["09:30", "10:00", "10:30", "11:00", "11:30", "12:00"];

/** The real onboarding presets, drawn in each one's starting theme. */
export function TradePreview() {
  const [category, setCategory] = useState<Category>("barbershop");
  const [service, setService] = useState(0);
  const [time, setTime] = useState("10:30");
  const { terms, theme, sampleServices } = CATEGORY_PRESETS[category];
  const dark = theme.mode === "dark";
  const radius = RADIUS[theme.radius];
  const line = dark ? "rgb(255 255 255 / 0.16)" : "rgb(0 0 0 / 0.12)";

  return (
    <section aria-label="Preview by type of business" className="min-w-0">
      <div className="mb-4 flex flex-wrap gap-1.5">
        {CATEGORIES.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === category}
            onClick={() => {
              setCategory(option);
              setService(0);
            }}
            className={cn(
              "h-9 cursor-pointer rounded-full border px-3.5 text-sm font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
              option === category
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground hover:border-border-strong hover:text-foreground",
            )}
          >
            {CATEGORY_PRESETS[option].label}
          </button>
        ))}
      </div>
      <div
        key={category}
        className="animate-slot-in flex flex-col gap-6 border p-6 shadow-xl shadow-black/5 sm:p-8"
        style={{
          background: dark ? "#171614" : "#ffffff",
          color: dark ? "#f4f2ee" : "#1b1b1b",
          borderColor: line,
          borderRadius: `min(${radius}, 22px)`,
          fontFamily: FONT[theme.font],
        }}
      >
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-2xl font-semibold">{EXAMPLES[category]}</h2>
          <p className="text-sm opacity-75">Any {terms.staff.toLowerCase()}</p>
        </div>
        <div role="group" aria-label="Service" className="flex flex-col">
          {sampleServices.map(({ name, durationMin }, index) => (
            <button
              key={name}
              type="button"
              aria-pressed={index === service}
              onClick={() => setService(index)}
              className="flex min-h-13 cursor-pointer items-center gap-3 border-t text-left outline-offset-2 focus-visible:outline-2"
              style={{ borderColor: line }}
            >
              <span
                aria-hidden
                className="size-3 rounded-full border"
                style={{
                  borderColor: index === service ? theme.brand : line,
                  background: index === service ? theme.brand : "transparent",
                }}
              />
              <span className="flex-1 font-medium">{name}</span>
              <span className="text-sm tabular-nums opacity-75">
                {durationMin} min
              </span>
            </button>
          ))}
        </div>
        <div
          role="group"
          aria-label="Start time"
          className="grid grid-cols-3 gap-2 sm:grid-cols-6"
        >
          {TIMES.map((option) => {
            const taken = option === "11:00";
            const picked = option === time;
            return (
              <button
                key={option}
                type="button"
                disabled={taken}
                aria-pressed={picked}
                aria-label={taken ? `${option}, taken` : undefined}
                onClick={() => setTime(option)}
                className="h-10 cursor-pointer border text-sm font-medium tabular-nums outline-offset-2 focus-visible:outline-2 disabled:cursor-not-allowed disabled:line-through disabled:opacity-45"
                style={{
                  borderRadius: radius,
                  borderColor: picked ? theme.accent : line,
                  background: picked ? theme.accent : "transparent",
                  color: picked ? readableText(theme.accent) : undefined,
                }}
              >
                {option}
              </button>
            );
          })}
        </div>
        <p
          aria-live="polite"
          className="flex min-h-12 items-center justify-center px-5 py-2.5 text-center text-sm font-semibold"
          style={{
            background: theme.brand,
            color: readableText(theme.brand),
            borderRadius: radius,
          }}
        >
          {terms.booking}: {sampleServices[service].name} at {time}
        </p>
      </div>
    </section>
  );
}
