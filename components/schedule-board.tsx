import { SCHEDULE_HOUR_REM } from "@/lib/constants";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export type BoardBooking = {
  id: string;
  staff: number;
  startMin: number;
  durationMin: number;
  title: string;
  /** Drawn solid, and animated as it arrives. */
  fresh?: boolean;
};

/** One day, with a column for each person. */
export function ScheduleBoard({
  staff,
  bookings,
  startMin,
  endMin,
}: {
  staff: string[];
  bookings: BoardBooking[];
  startMin: number;
  endMin: number;
}) {
  const hours = Array.from(
    { length: (endMin - startMin) / 60 },
    (_, index) => startMin + index * 60,
  );
  const rem = (minutes: number) => `${(minutes / 60) * SCHEDULE_HOUR_REM}rem`;

  return (
    <div className="grid min-w-0 grid-cols-[3rem_1fr] sm:grid-cols-[4rem_1fr]">
      <div className="pt-12" aria-hidden>
        {hours.map((hour) => (
          <div
            key={hour}
            className="-mt-2 mb-2 text-xs text-muted-foreground tabular-nums"
            style={{ height: rem(60) }}
          >
            {formatTime(hour)}
          </div>
        ))}
      </div>
      <div
        className="grid min-w-0"
        style={{ gridTemplateColumns: `repeat(${staff.length}, minmax(0, 1fr))` }}
      >
        {staff.map((person, column) => (
          <div key={person} className="min-w-0 border-l">
            <p className="h-12 truncate px-2 pt-2.5 sm:px-4 text-sm font-medium">
              {person}
            </p>
            <ul
              aria-label={person}
              className="relative border-t"
              style={{
                height: rem(endMin - startMin),
                backgroundImage:
                  "linear-gradient(to bottom, transparent calc(100% - 1px), var(--border) 1px)",
                backgroundSize: `100% ${SCHEDULE_HOUR_REM}rem`,
              }}
            >
              {bookings
                .filter((booking) => booking.staff === column)
                .map((booking) => (
                  <li
                    key={booking.id}
                    className={cn(
                      "absolute inset-x-0.5 flex flex-col overflow-hidden rounded-lg px-1.5 text-xs leading-tight font-medium transition-colors duration-700 sm:inset-x-1.5 sm:px-3",
                      booking.durationMin >= 45 ? "gap-0.5 py-2" : "justify-center",
                      booking.fresh
                        ? "animate-booking-land bg-primary text-primary-foreground"
                        : "bg-[color-mix(in_oklch,var(--primary)_12%,var(--card))] text-accent-foreground",
                    )}
                    style={{
                      top: `calc(${rem(booking.startMin - startMin)} + 2px)`,
                      height: `calc(${rem(booking.durationMin)} - 5px)`,
                    }}
                  >
                    <span className="block truncate">{booking.title}</span>
                    {booking.durationMin >= 45 && (
                      <span className="block truncate font-normal tabular-nums opacity-85">
                        {formatTime(booking.startMin)}
                      </span>
                    )}
                    {booking.durationMin < 45 && (
                      <span className="sr-only">
                        {formatTime(booking.startMin)}
                      </span>
                    )}
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
