"use client";

import type { FunctionReturnType } from "convex/server";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { api } from "@/convex/_generated/api";
import {
  addDaysToDateString,
  dateStringInZone,
  timeZoneOffsetMinutes,
} from "@/convex/lib/availability";
import { SLOT_DAYS } from "@/convex/lib/constants";
import { useVisitorTimeZone } from "@/hooks/use-visitor-time-zone";
import {
  formatClockInZone,
  formatDateString,
  formatUtcOffset,
} from "@/lib/format";
import { cn } from "@/lib/utils";

/** A week of days, then the free times on the chosen day. */
export function WeekPicker({
  days,
  from,
  date,
  now,
  timeZone,
  maxAdvanceDays,
  selected,
  onWeek,
  onDate,
  onSelect,
}: {
  /** undefined while loading. */
  days: FunctionReturnType<typeof api.portal.slots> | undefined;
  /** First day shown. */
  from: string;
  /** The chosen day, or null for the first day with a free time. */
  date: string | null;
  now: number;
  timeZone: string;
  maxAdvanceDays: number;
  selected: number | null;
  onWeek: (from: string) => void;
  onDate: (date: string) => void;
  onSelect: (startsAt: number) => void;
}) {
  const zone = useVisitorTimeZone(timeZone);
  const today = dateStringInZone(now, timeZone);
  const last = addDaysToDateString(today, maxAdvanceDays);
  const next = addDaysToDateString(from, SLOT_DAYS);
  const previous = addDaysToDateString(from, -SLOT_DAYS);
  const dates = Array.from({ length: SLOT_DAYS }, (_, index) =>
    addDaysToDateString(from, index),
  );
  const chosen =
    date ?? days?.find((day) => day.slots.length > 0)?.date ?? null;
  const slots = days?.find((day) => day.date === chosen)?.slots ?? [];
  const visitorDiffers = slots.some(
    ({ startsAt }) =>
      timeZoneOffsetMinutes(startsAt, zone) !==
      timeZoneOffsetMinutes(startsAt, timeZone),
  );
  const labels = slots.map((slot) => formatClockInZone(slot.startsAt, timeZone));

  return (
    <div className="@container flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <p className="font-medium">
          {formatDateString(from, { month: "long", year: "numeric" })}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            className="size-11"
            aria-label="Previous week"
            disabled={from <= today}
            onClick={() => onWeek(previous < today ? today : previous)}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            className="size-11"
            aria-label="Next week"
            disabled={next > last}
            onClick={() => onWeek(next)}
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </div>

      <div role="group" aria-label="Day" className="grid grid-cols-7 gap-1 @md:gap-2">
        {dates.map((day) => {
          const count = days?.find((entry) => entry.date === day)?.slots.length;
          const isChosen = day === chosen;
          return (
            <button
              key={day}
              type="button"
              aria-pressed={isChosen}
              aria-label={`${formatDateString(day, { weekday: "long", month: "long", day: "numeric" })}${count === 0 ? ", no free times" : ""}`}
              disabled={!count}
              onClick={() => onDate(day)}
              className={cn(
                "flex min-h-16 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-(--radius) border text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-default disabled:border-transparent disabled:text-muted-foreground",
                isChosen
                  ? "border-foreground bg-foreground text-background"
                  : "enabled:hover:border-border-strong",
              )}
            >
              <span className="text-xs">
                {formatDateString(day, { weekday: "short" })}
              </span>
              <span
                className={cn(
                  "text-lg font-semibold tabular-nums",
                  count === 0 && "font-normal line-through decoration-1",
                )}
              >
                {formatDateString(day, { day: "numeric" })}
              </span>
            </button>
          );
        })}
      </div>

      {days === undefined ? (
        <div
          aria-busy="true"
          aria-label="Loading times"
          className="grid grid-cols-3 gap-2 @md:grid-cols-4"
        >
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} className="h-12 rounded-(--radius)" />
          ))}
        </div>
      ) : slots.length === 0 ? (
        <div className="flex flex-col items-start gap-4 border-t pt-6">
          <p className="text-muted-foreground">
            {chosen === null
              ? "No free times this week."
              : "No free times left on this day."}
          </p>
          {next <= last && (
            <Button
              type="button"
              variant="outline"
              onClick={() => onWeek(next)}
            >
              Try the next week
            </Button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div
            role="group"
            aria-label="Start time"
            className="grid grid-cols-3 gap-2 @md:grid-cols-4"
          >
            {slots.map(({ startsAt }, index) => {
              const label = labels[index];
              const repeated = labels.indexOf(label) !== labels.lastIndexOf(label);
              return (
                <button
                  key={startsAt}
                  type="button"
                  aria-pressed={startsAt === selected}
                  aria-label={
                    visitorDiffers
                      ? `${label}, ${formatClockInZone(startsAt, zone)} your time`
                      : undefined
                  }
                  onClick={() => onSelect(startsAt)}
                  className={cn(
                    "flex min-h-12 cursor-pointer flex-col items-center justify-center rounded-(--radius) border px-1 py-1.5 text-sm font-medium tabular-nums transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring",
                    startsAt === selected
                      ? "border-foreground bg-foreground text-background"
                      : "hover:border-border-strong hover:bg-muted",
                  )}
                >
                  {label}
                  {repeated && (
                    <span className="text-xs font-normal">
                      {formatUtcOffset(
                        timeZoneOffsetMinutes(startsAt, timeZone),
                      )}
                    </span>
                  )}
                  {visitorDiffers && (
                    <span className="text-xs font-normal opacity-80">
                      {formatClockInZone(startsAt, zone)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <p className="text-sm text-muted-foreground">
            Times are in {timeZone.replaceAll("_", " ")}.
            {visitorDiffers &&
              ` The smaller times are yours, in ${zone.replaceAll("_", " ")}.`}
          </p>
        </div>
      )}
    </div>
  );
}
