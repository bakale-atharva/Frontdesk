"use client";

import { useEffect, useState } from "react";
import { BookingPagePreview } from "@/components/booking-page-preview";
import {
  DAY_END,
  DAY_START,
  EXAMPLE_DAYS,
} from "@/components/marketing/example-days";
import { ScheduleBoard, type BoardBooking } from "@/components/schedule-board";
import {
  CATEGORIES,
  CATEGORY_PRESETS,
  type Category,
} from "@/convex/lib/categories";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const OFFERED = [630, 660, 690, 720, 750, 780];
const ARRIVE_EVERY_MS = 2200;

/** Book on the customer's page and watch it land in the business's day. */
export function LiveDay() {
  const [category, setCategory] = useState<Category>("barbershop");
  // The first day is there from the start; only a switch is animated.
  const [switched, setSwitched] = useState(false);
  return (
    <section aria-label="Try a booking">
      <div
        role="group"
        aria-label="Type of business"
        className="mb-8 flex flex-wrap gap-2.5"
      >
        {CATEGORIES.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === category}
            onClick={() => {
              setCategory(option);
              setSwitched(true);
            }}
            className={cn(
              "h-10 cursor-pointer rounded-full border px-5 text-sm font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
              option === category
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground hover:border-border-strong hover:text-foreground",
            )}
          >
            {CATEGORY_PRESETS[option].label}
          </button>
        ))}
      </div>
      <Day key={category} category={category} animate={switched} />
    </section>
  );
}

function Day({
  category,
  animate,
}: {
  category: Category;
  animate: boolean;
}) {
  const { terms, theme, sampleServices } = CATEGORY_PRESETS[category];
  const { name, staff, booked, arriving } = EXAMPLE_DAYS[category];

  const toBooking = (
    [person, startMin, service]: (typeof booked)[number],
    fresh: boolean,
  ): BoardBooking => ({
    id: `${person}-${startMin}`,
    staff: person,
    startMin,
    durationMin: sampleServices[service].durationMin,
    title: sampleServices[service].name,
    fresh,
  });

  const [bookings, setBookings] = useState(() =>
    booked.map((entry) => toBooking(entry, false)),
  );
  const [service, setService] = useState(0);
  const [time, setTime] = useState<number | null>(690);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const timers = arriving.map((entry, index) =>
      setTimeout(
        () =>
          setBookings((current) => {
            const next = toBooking(entry, true);
            return isFree(current, next.staff, next.startMin, next.durationMin)
              ? add(current, next)
              : current;
          }),
        ARRIVE_EVERY_MS * (index + 1),
      ),
    );
    return () => timers.forEach(clearTimeout);
    // Mounted once per category through `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { durationMin } = sampleServices[service];
  const freeStaff = (startMin: number) =>
    staff
      .map((_, person) => person)
      .filter((person) => isFree(bookings, person, startMin, durationMin));
  const times = OFFERED.map((startMin) => ({
    startMin,
    taken: freeStaff(startMin).length === 0,
  }));
  const picked = time !== null && freeStaff(time).length > 0 ? time : null;

  function book() {
    if (picked === null) return;
    const [person] = freeStaff(picked);
    setBookings((current) =>
      add(current, toBooking([person, picked, service], true)),
    );
    setTime(null);
    setMessage(`Booked with ${staff[person]} at ${formatTime(picked)}.`);
  }

  return (
    <div
      className={cn(
        "stage grid gap-12 rounded-3xl px-4 py-8 sm:p-10 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] xl:gap-14 xl:p-14",
        animate && "animate-swap-in",
      )}
    >
      <div className="flex min-w-0 flex-col gap-5">
        <h2 className="text-sm font-medium">What your customer sees</h2>
        <BookingPagePreview
          name={name}
          terms={terms}
          theme={theme}
          services={sampleServices}
          interaction={{
            service,
            time: picked,
            times,
            message,
            onService: setService,
            onTime: setTime,
            onBook: book,
          }}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-5">
        <h2 className="text-sm font-medium">What you see</h2>
        <div className="flex flex-1 flex-col gap-6 rounded-2xl bg-card p-4 pt-6 text-card-foreground shadow-2xl shadow-black/25 sm:p-8">
          <div className="flex items-baseline justify-between gap-4">
            <p className="text-lg font-semibold tracking-tight">Today</p>
            <p className="text-sm text-muted-foreground tabular-nums">
              {bookings.length} {terms.bookingPlural.toLowerCase()}
            </p>
          </div>
          <ScheduleBoard
            staff={staff}
            bookings={bookings}
            startMin={DAY_START}
            endMin={DAY_END}
          />
        </div>
      </div>
    </div>
  );
}

function isFree(
  bookings: BoardBooking[],
  staff: number,
  startMin: number,
  durationMin: number,
) {
  const endMin = startMin + durationMin;
  return (
    endMin <= DAY_END &&
    bookings.every(
      (booking) =>
        booking.staff !== staff ||
        booking.startMin >= endMin ||
        booking.startMin + booking.durationMin <= startMin,
    )
  );
}

/** Only the newest booking stays highlighted. */
function add(bookings: BoardBooking[], next: BoardBooking) {
  return [
    ...bookings.map((booking) => ({ ...booking, fresh: false })),
    next,
  ];
}
