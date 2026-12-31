import type { Doc } from "@/convex/_generated/dataModel";
import {
  addDaysToDateString,
  timeZoneOffsetMinutes,
} from "@/convex/lib/availability";
import { DAY_MINUTES, MINUTE_MS, WEEKDAY_ORDER } from "@/convex/lib/constants";
import { STANDARD_DAY } from "@/lib/constants";

type Range = Pick<Doc<"weeklyHours">, "startMin" | "endMin">;

/** 0 is Sunday, for a date like "2027-01-04". */
export function weekdayOf(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/** The first day of the week the date is in. */
export function weekStart(date: string): string {
  const position = WEEKDAY_ORDER.findIndex(
    (weekday) => weekday === weekdayOf(date),
  );
  return addDaysToDateString(date, -position);
}

/**
 * Minutes from midnight on `date` by the wall clock, held inside the day so
 * that anything crossing midnight stops at its edge.
 */
export function minuteOnDate(
  ms: number,
  date: string,
  timeZone: string,
): number {
  const local = ms + timeZoneOffsetMinutes(ms, timeZone) * MINUTE_MS;
  const minutes = (local - Date.parse(`${date}T00:00:00Z`)) / MINUTE_MS;
  return Math.min(DAY_MINUTES, Math.max(0, minutes));
}

/** Whole hours that fit every range, or a standard day when there are none. */
export function dayExtent(ranges: Range[]): Range {
  const shown = ranges.length > 0 ? ranges : [STANDARD_DAY];
  const startMin = Math.min(...shown.map((range) => range.startMin));
  const endMin = Math.max(...shown.map((range) => range.endMin));
  return {
    startMin: Math.floor(startMin / 60) * 60,
    endMin: Math.ceil(endMin / 60) * 60,
  };
}

/** What's left of the day once working hours are taken out. */
export function closedRanges(open: Range[], extent: Range): Range[] {
  const closed: Range[] = [];
  let from = extent.startMin;
  for (const range of [...open].sort((a, b) => a.startMin - b.startMin)) {
    if (range.startMin > from) {
      closed.push({ startMin: from, endMin: range.startMin });
    }
    from = Math.max(from, range.endMin);
  }
  if (from < extent.endMin) {
    closed.push({ startMin: from, endMin: extent.endMin });
  }
  return closed;
}
