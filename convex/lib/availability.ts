import { TZDate, tzOffset } from "@date-fns/tz";
import type { Doc } from "../_generated/dataModel";
import {
  DATE_PATTERN,
  DAY_MINUTES,
  DAY_MS,
  HOUR_MS,
  LOCAL_DATE_TIME_PATTERN,
  MAX_RANGES_PER_DAY,
  MINUTE_MS,
  WEEKDAY_NAMES,
} from "./constants";
import type { BookingRules } from "./rules";

/** One stretch of work on a weekday, as minutes after local midnight. */
export type WeeklyRange = Pick<
  Doc<"weeklyHours">,
  "weekday" | "startMin" | "endMin"
>;

type Interval = Pick<Doc<"timeOff">, "startsAt" | "endsAt">;
type CalendarDate = NonNullable<ReturnType<typeof parseDateString>>;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function parseDateString(value: string) {
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (year < 1900 || year > 2999 || monthIndex < 0 || monthIndex > 11) {
    return null;
  }
  if (day < 1 || day > 31) return null;
  const test = new Date(Date.UTC(year, monthIndex, day));
  if (
    test.getUTCFullYear() !== year ||
    test.getUTCMonth() !== monthIndex ||
    test.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, monthIndex, day };
}

function formatUtcDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function addDaysToDateString(value: string, days: number): string {
  const parsed = parseDateString(value);
  if (!parsed) throw new Error("Invalid calendar date.");
  return formatUtcDate(
    new Date(Date.UTC(parsed.year, parsed.monthIndex, parsed.day + days)),
  );
}

/** The local calendar date (YYYY-MM-DD) for a UTC instant in a timezone. */
export function dateStringInZone(ms: number, timeZone: string): string {
  const local = TZDate.tz(timeZone, ms);
  return `${local.getFullYear()}-${pad(local.getMonth() + 1)}-${pad(local.getDate())}`;
}

/** The local 24-hour clock ("09:30") for a UTC instant in a timezone. */
export function timeStringInZone(ms: number, timeZone: string): string {
  const local = TZDate.tz(timeZone, ms);
  return `${pad(local.getHours())}:${pad(local.getMinutes())}`;
}

/** UTC offset in minutes, positive east of Greenwich. */
export function timeZoneOffsetMinutes(ms: number, timeZone: string): number {
  return tzOffset(timeZone, new Date(ms));
}

/**
 * Every UTC instant whose wall clock in `timeZone` reads exactly this date and
 * time. Empty during a spring-forward gap, two during a fall-back overlap.
 */
function exactWallOccurrences(
  timeZone: string,
  date: CalendarDate,
  hour: number,
  minute: number,
): number[] {
  const asUtc = Date.UTC(date.year, date.monthIndex, date.day, hour, minute);
  const offsets = new Set<number>();
  for (const delta of [-DAY_MS, -HOUR_MS, 0, HOUR_MS, DAY_MS]) {
    offsets.add(tzOffset(timeZone, new Date(asUtc + delta)));
  }
  const matches: number[] = [];
  for (const offset of offsets) {
    const candidate = asUtc - offset * MINUTE_MS;
    const local = TZDate.tz(timeZone, candidate);
    if (
      local.getFullYear() === date.year &&
      local.getMonth() === date.monthIndex &&
      local.getDate() === date.day &&
      local.getHours() === hour &&
      local.getMinutes() === minute &&
      local.getSeconds() === 0 &&
      local.getMilliseconds() === 0
    ) {
      matches.push(candidate);
    }
  }
  matches.sort((a, b) => a - b);
  return [...new Set(matches)];
}

/**
 * Converts local wall clock minutes after midnight to a UTC instant.
 * A range start takes the first occurrence of an ambiguous time; a range end
 * takes the last, so a fall-back hour is included in full. A time inside a
 * spring-forward gap moves forward to the first real minute after the gap.
 */
export function wallTimeToUtc(
  timeZone: string,
  dateString: string,
  minutes: number,
  edge: "start" | "end",
): number {
  if (!Number.isInteger(minutes) || minutes < 0) {
    throw new Error("Local time must be a whole number of minutes.");
  }
  if (!parseDateString(dateString)) throw new Error("Invalid calendar date.");
  for (let shift = 0; shift <= DAY_MINUTES; shift += 1) {
    const total = minutes + shift;
    const dayOffset = Math.floor(total / DAY_MINUTES);
    const withinDay = total - dayOffset * DAY_MINUTES;
    const date = parseDateString(addDaysToDateString(dateString, dayOffset));
    if (!date) throw new Error("Invalid calendar date.");
    const hour = Math.floor(withinDay / 60);
    const minute = withinDay % 60;
    const occurrences = exactWallOccurrences(timeZone, date, hour, minute);
    if (occurrences.length > 0) {
      return edge === "start"
        ? occurrences[0]
        : occurrences[occurrences.length - 1];
    }
  }
  throw new Error(
    `Could not resolve ${minutes} minutes in ${timeZone} on ${dateString}.`,
  );
}

/** Reads a datetime-local input as wall time in the business's timezone. */
export function localDateTimeToUtc(
  timeZone: string,
  value: string,
  edge: "start" | "end",
): number | null {
  const match = LOCAL_DATE_TIME_PATTERN.exec(value);
  if (!match) return null;
  const dateString = `${match[1]}-${match[2]}-${match[3]}`;
  if (!parseDateString(dateString)) return null;
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return wallTimeToUtc(timeZone, dateString, hour * 60 + minute, edge);
}

/** Shared by the editor and the mutation. Returns a user-facing message. */
export function weeklyRangesProblem(ranges: WeeklyRange[]): string | null {
  if (ranges.length > 7 * MAX_RANGES_PER_DAY) {
    return `Keep up to ${MAX_RANGES_PER_DAY} ranges per day.`;
  }
  const byDay = new Map<number, WeeklyRange[]>();
  for (const range of ranges) {
    if (
      !Number.isInteger(range.weekday) ||
      range.weekday < 0 ||
      range.weekday > 6
    ) {
      return "Choose a valid weekday.";
    }
    if (
      !Number.isInteger(range.startMin) ||
      !Number.isInteger(range.endMin)
    ) {
      return "Hours must use whole minutes.";
    }
    if (range.startMin < 0 || range.startMin >= DAY_MINUTES) {
      return "Hours must start within the day.";
    }
    if (range.endMin <= 0 || range.endMin > DAY_MINUTES) {
      return "Hours must end within the day.";
    }
    if (range.endMin <= range.startMin) {
      return "Each range must end after it starts.";
    }
    const list = byDay.get(range.weekday) ?? [];
    list.push(range);
    byDay.set(range.weekday, list);
  }
  for (const [weekday, list] of byDay) {
    if (list.length > MAX_RANGES_PER_DAY) {
      return `Keep up to ${MAX_RANGES_PER_DAY} ranges on ${WEEKDAY_NAMES[weekday]}.`;
    }
    list.sort((a, b) => a.startMin - b.startMin);
    for (let index = 1; index < list.length; index += 1) {
      if (list[index].startMin < list[index - 1].endMin) {
        return `${WEEKDAY_NAMES[weekday]} has overlapping ranges. Leave a gap between them or join them.`;
      }
    }
  }
  return null;
}

function mergeIntervals(intervals: Interval[]): Interval[] {
  const sorted = intervals
    .filter((interval) => interval.endsAt > interval.startsAt)
    .sort((a, b) => a.startsAt - b.startsAt || a.endsAt - b.endsAt);
  const merged: Interval[] = [];
  for (const interval of sorted) {
    const last = merged[merged.length - 1];
    if (last && interval.startsAt <= last.endsAt) {
      last.endsAt = Math.max(last.endsAt, interval.endsAt);
    } else {
      merged.push({ ...interval });
    }
  }
  return merged;
}

/** Joins everyone's ranges into the hours the business is open. */
export function mergeRanges(ranges: WeeklyRange[]): WeeklyRange[] {
  const sorted = ranges
    .map(({ weekday, startMin, endMin }) => ({ weekday, startMin, endMin }))
    .sort((a, b) => a.weekday - b.weekday || a.startMin - b.startMin);
  const merged: WeeklyRange[] = [];
  for (const range of sorted) {
    const last = merged[merged.length - 1];
    if (last?.weekday === range.weekday && range.startMin <= last.endMin) {
      last.endMin = Math.max(last.endMin, range.endMin);
    } else {
      merged.push(range);
    }
  }
  return merged;
}

/** Each step of the local day, as UTC. A repeated hour counts twice. */
function wallTimesOfDay(timeZone: string, date: CalendarDate, step: number) {
  const times: number[] = [];
  for (let minute = 0; minute < DAY_MINUTES; minute += step) {
    times.push(
      ...exactWallOccurrences(
        timeZone,
        date,
        Math.floor(minute / 60),
        minute % 60,
      ),
    );
  }
  return times;
}

/**
 * Pure slot engine. Working hours in the business's timezone, minus time off
 * and busy bookings (with buffers), then notice and book-ahead limits.
 * Returns UTC instants with the staff free at each start time.
 */
export function slotsForDay(
  input: {
    timeZone: string;
    rules: BookingRules;
    service: Pick<Doc<"services">, "durationMin" | "bufferMin">;
    staff: Doc<"staff">[];
    weeklyHours: Doc<"weeklyHours">[];
    timeOff: Doc<"timeOff">[];
    /** Bookings. `blockedUntil` includes the service buffer. */
    busy: Pick<Doc<"bookings">, "staffId" | "startsAt" | "blockedUntil">[];
  },
  dateString: string,
  now: number,
) {
  const date = parseDateString(dateString);
  if (!date) return [];
  const step = input.rules.slotStepMin;
  if (!Number.isInteger(step) || step <= 0 || step > DAY_MINUTES) return [];
  const durationMs = input.service.durationMin * MINUTE_MS;
  const bufferMs = input.service.bufferMin * MINUTE_MS;
  if (
    !Number.isFinite(durationMs) ||
    durationMs <= 0 ||
    !Number.isFinite(bufferMs) ||
    bufferMs < 0
  ) {
    return [];
  }
  const weekday = new Date(
    Date.UTC(date.year, date.monthIndex, date.day),
  ).getUTCDay();
  const earliest = now + input.rules.minNoticeMin * MINUTE_MS;
  const latest = now + input.rules.maxAdvanceDays * DAY_MS;
  const byStart = new Map<number, Doc<"staff">[]>();
  // The same for everyone, and slow to work out, so only once and if needed.
  let candidates: number[] | null = null;

  for (const person of input.staff) {
    const staffId = person._id;
    const intervals = mergeIntervals(
      input.weeklyHours
        .filter((range) => range.staffId === staffId && range.weekday === weekday)
        .map((range) => ({
          startsAt: wallTimeToUtc(
            input.timeZone,
            dateString,
            range.startMin,
            "start",
          ),
          endsAt: wallTimeToUtc(
            input.timeZone,
            dateString,
            range.endMin,
            "end",
          ),
        })),
    );
    if (intervals.length === 0) continue;

    const off = input.timeOff.filter(
      (range) => range.staffId === null || range.staffId === staffId,
    );
    const busy = input.busy.filter((range) => range.staffId === staffId);
    const starts = new Set<number>();

    candidates ??= wallTimesOfDay(input.timeZone, date, step).filter(
      (start) => start >= earliest && start <= latest,
    );
    for (const start of candidates) {
      const end = start + durationMs;
      const worksThen = intervals.some(
        (interval) => interval.startsAt <= start && end <= interval.endsAt,
      );
      const isOff = off.some(
        (range) => start < range.endsAt && end > range.startsAt,
      );
      const isBusy = busy.some(
        (range) =>
          start < range.blockedUntil && end + bufferMs > range.startsAt,
      );
      if (worksThen && !isOff && !isBusy) starts.add(start);
    }

    for (const start of starts) {
      const free = byStart.get(start);
      if (free) free.push(person);
      else byStart.set(start, [person]);
    }
  }

  return [...byStart.entries()]
    .sort(([a], [b]) => a - b)
    .map(([startsAt, staff]) => ({
      startsAt,
      endsAt: startsAt + durationMs,
      staff,
    }));
}
