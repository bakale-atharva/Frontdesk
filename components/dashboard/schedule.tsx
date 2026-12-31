"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import {
  BookingRow,
  type DashboardBooking,
} from "@/components/dashboard/booking-row";
import { useBookingSheet } from "@/components/dashboard/booking-sheet";
import {
  ScheduleBoard,
  type BoardBlock,
} from "@/components/schedule-board";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace } from "@/components/workspace/workspace-gate";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  addDaysToDateString,
  dateStringInZone,
  parseDateString,
} from "@/convex/lib/availability";
import { MAX_SCHEDULE_DAYS } from "@/convex/lib/constants";
import { useClock } from "@/hooks/use-clock";
import { useIsMobile } from "@/hooks/use-mobile";
import { SCHEDULE_VIEWS } from "@/lib/constants";
import { formatClockInZone, formatDateString } from "@/lib/format";
import {
  closedRanges,
  dayExtent,
  minuteOnDate,
  weekdayOf,
  weekStart,
} from "@/lib/schedule";
import { cn } from "@/lib/utils";

type Days = FunctionReturnType<typeof api.bookings.schedule>;
type OpenBooking = (id: Id<"bookings">) => void;

export function Schedule() {
  const { business } = useWorkspace();
  const { timezone, terms } = business;
  const now = useClock();
  const isMobile = useIsMobile();
  const today = dateStringInZone(now, timezone);
  const [view, setView] =
    useState<(typeof SCHEDULE_VIEWS)[number]["value"]>("day");
  const [picked, setPicked] = useState<string | null>(null);
  const { openBooking, sheet } = useBookingSheet();

  const date = picked ?? today;
  const days = view === "day" ? 1 : MAX_SCHEDULE_DAYS;
  const from = view === "day" ? date : weekStart(date);
  const data = useQuery(api.bookings.schedule, { from, days });
  const dates = Array.from({ length: days }, (_, index) =>
    addDaysToDateString(from, index),
  );
  const cancelled =
    data?.bookings.filter((booking) => booking.status === "cancelled") ?? [];
  const kept =
    data?.bookings.filter((booking) => booking.status !== "cancelled") ?? [];
  const title =
    view === "day"
      ? formatDateString(date, {
          weekday: "long",
          month: "long",
          day: "numeric",
        })
      : `${formatDateString(from, { month: "short", day: "numeric" })} to ${formatDateString(dates[days - 1], { month: "short", day: "numeric" })}`;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
            <p role="status" className="text-muted-foreground">
              {data === undefined
                ? "Loading…"
                : `${kept.length} ${(kept.length === 1 ? terms.booking : terms.bookingPlural).toLowerCase()}`}
            </p>
          </div>
          <div role="group" aria-label="View" className="flex gap-2">
            {SCHEDULE_VIEWS.map(({ value, label }) => (
              <Button
                key={value}
                variant={view === value ? "default" : "outline"}
                aria-pressed={view === value}
                onClick={() => setView(value)}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="size-10"
            aria-label={view === "day" ? "Previous day" : "Previous week"}
            onClick={() => setPicked(addDaysToDateString(date, -days))}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-10"
            aria-label={view === "day" ? "Next day" : "Next week"}
            onClick={() => setPicked(addDaysToDateString(date, days))}
          >
            <ChevronRight aria-hidden />
          </Button>
          <Button
            variant="outline"
            disabled={dates.includes(today)}
            onClick={() => setPicked(null)}
          >
            Today
          </Button>
          <Input
            type="date"
            aria-label="Go to date"
            className="w-auto bg-card"
            value={date}
            onChange={(event) => {
              if (parseDateString(event.target.value) !== null) {
                setPicked(event.target.value);
              }
            }}
          />
        </div>
      </header>

      {data === undefined ? (
        <Skeleton
          aria-label="Loading the schedule"
          className="h-128 w-full rounded-3xl"
        />
      ) : isMobile ? (
        <DayLists
          dates={dates}
          bookings={kept}
          timeZone={timezone}
          today={today}
          onOpen={openBooking}
        />
      ) : view === "day" ? (
        <DayBoard
          date={date}
          data={data}
          bookings={kept}
          now={date === today ? now : null}
          onOpen={openBooking}
        />
      ) : (
        <WeekColumns
          dates={dates}
          bookings={kept}
          timeZone={timezone}
          today={today}
          onOpen={openBooking}
          onDay={(day) => {
            setPicked(day);
            setView("day");
          }}
        />
      )}

      {cancelled.length > 0 && (
        <section className="flex flex-col gap-3 rounded-3xl border bg-card p-6 sm:px-8">
          <h2 className="font-semibold tracking-tight">
            Cancelled ({cancelled.length})
          </h2>
          <ul>
            {cancelled.map((booking) => (
              <BookingRow
                key={booking._id}
                booking={booking}
                timeZone={timezone}
                showDate={view === "week"}
                onOpen={openBooking}
              />
            ))}
          </ul>
        </section>
      )}
      {sheet}
    </div>
  );
}

function DayBoard({
  date,
  data,
  bookings,
  now,
  onOpen,
}: {
  date: string;
  data: Days;
  bookings: DashboardBooking[];
  /** null unless the board shows today. */
  now: number | null;
  onOpen: OpenBooking;
}) {
  const { business } = useWorkspace();
  const { timezone, terms } = business;
  const team = useQuery(api.team.list);
  const availability = useQuery(api.availability.list);
  if (team === undefined || availability === undefined) {
    return <Skeleton className="h-128 w-full rounded-3xl" />;
  }
  const minute = (ms: number) => minuteOnDate(ms, date, timezone);
  const booked = new Set(bookings.map((booking) => booking.staffId));
  const staff = team.staff.filter(
    (person) => person.active || booked.has(person._id),
  );
  if (staff.length === 0) {
    return (
      <Empty>
        Add {terms.staffPlural.toLowerCase()} to your team and their days show
        up here.
      </Empty>
    );
  }
  const hours = availability.weeklyHours.filter(
    (range) =>
      range.weekday === weekdayOf(date) &&
      staff.some((person) => person._id === range.staffId),
  );
  const extent = dayExtent([
    ...hours,
    ...bookings.map(({ startsAt, endsAt }) => ({
      startMin: minute(startsAt),
      endMin: minute(endsAt),
    })),
  ]);
  const blocks = staff.flatMap((person, column): BoardBlock[] => [
    ...closedRanges(
      hours.filter((range) => range.staffId === person._id),
      extent,
    ).map((range) => ({ ...range, staff: column })),
    ...data.timeOff
      .filter((off) => off.staffId === null || off.staffId === person._id)
      .map((off) => ({
        staff: column,
        startMin: Math.max(extent.startMin, minute(off.startsAt)),
        endMin: Math.min(extent.endMin, minute(off.endsAt)),
        label: off.reason === "" ? "Time off" : `Time off: ${off.reason}`,
      }))
      .filter((off) => off.endMin > off.startMin),
  ]);
  return (
    <section
      aria-label="Day by person"
      className="rounded-3xl border bg-card p-4 sm:p-6"
    >
      <ScheduleBoard
        staff={staff.map((person) => person.name)}
        bookings={bookings.map((booking) => ({
          id: booking._id,
          staff: staff.findIndex((person) => person._id === booking.staffId),
          startMin: minute(booking.startsAt),
          durationMin: minute(booking.endsAt) - minute(booking.startsAt),
          title: booking.customer.name,
          detail: booking.serviceName,
          done: booking.status !== "confirmed",
        }))}
        startMin={extent.startMin}
        endMin={extent.endMin}
        blocks={blocks}
        nowMin={now === null ? undefined : minute(now)}
        onSelect={(id) => {
          const booking = bookings.find((entry) => entry._id === id);
          if (booking) onOpen(booking._id);
        }}
      />
    </section>
  );
}

function WeekColumns({
  dates,
  bookings,
  timeZone,
  today,
  onOpen,
  onDay,
}: {
  dates: string[];
  bookings: DashboardBooking[];
  timeZone: string;
  today: string;
  onOpen: OpenBooking;
  onDay: (date: string) => void;
}) {
  return (
    <section
      aria-label="Week"
      className="overflow-x-auto rounded-3xl border bg-card"
    >
      <div className="grid min-h-96 min-w-4xl grid-cols-7">
        {dates.map((date) => (
          <div key={date} className="min-w-0 border-l first:border-l-0">
            <button
              type="button"
              onClick={() => onDay(date)}
              aria-label={`Open ${formatDateString(date, { weekday: "long", month: "long", day: "numeric" })}`}
              className={cn(
                "flex w-full cursor-pointer items-baseline justify-between gap-2 border-b px-3 py-3.5 text-sm transition-colors outline-none -outline-offset-2 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring",
                date === today && "bg-accent font-semibold text-accent-foreground",
              )}
            >
              <span>{formatDateString(date, { weekday: "short" })}</span>
              <span className="tabular-nums">
                {formatDateString(date, { day: "numeric" })}
              </span>
            </button>
            <ul className="flex flex-col gap-1.5 p-1.5">
              {onDate(bookings, date, timeZone).map((booking) => (
                <li key={booking._id}>
                  <button
                    type="button"
                    onClick={() => onOpen(booking._id)}
                    className={cn(
                      "flex w-full cursor-pointer flex-col gap-0.5 rounded-lg px-2.5 py-2 text-left text-xs leading-snug outline-none hover:ring-2 hover:ring-primary/40 focus-visible:ring-3 focus-visible:ring-ring",
                      booking.status === "confirmed"
                        ? "bg-accent text-accent-foreground"
                        : "border text-muted-foreground",
                    )}
                  >
                    <span className="tabular-nums">
                      {formatClockInZone(booking.startsAt, timeZone)}
                    </span>
                    <span className="truncate font-medium">
                      {booking.customer.name}
                    </span>
                    <span className="truncate">{booking.staffName}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function DayLists({
  dates,
  bookings,
  timeZone,
  today,
  onOpen,
}: {
  dates: string[];
  bookings: DashboardBooking[];
  timeZone: string;
  today: string;
  onOpen: OpenBooking;
}) {
  const filled = dates
    .map((date) => ({ date, rows: onDate(bookings, date, timeZone) }))
    .filter(({ rows }) => rows.length > 0);
  if (filled.length === 0) {
    return (
      <Empty>
        {dates.length === 1 ? "Nothing booked this day." : "Nothing booked this week."}
      </Empty>
    );
  }
  return (
    <div className="flex flex-col gap-5">
      {filled.map(({ date, rows }) => (
        <section key={date} className="rounded-3xl border bg-card px-6 py-4">
          {dates.length > 1 && (
            <h2 className="py-2 font-semibold tracking-tight">
              {date === today ? "Today, " : ""}
              {formatDateString(date)}
            </h2>
          )}
          <ul>
            {rows.map((booking) => (
              <BookingRow
                key={booking._id}
                booking={booking}
                timeZone={timeZone}
                onOpen={onOpen}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-3xl border border-dashed bg-card/60 px-6 py-16 text-center text-muted-foreground">
      {children}
    </p>
  );
}

function onDate(bookings: DashboardBooking[], date: string, timeZone: string) {
  return bookings.filter(
    (booking) => dateStringInZone(booking.startsAt, timeZone) === date,
  );
}
