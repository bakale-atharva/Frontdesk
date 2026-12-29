import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const HOUR_REM = 3.5;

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
  const rem = (minutes: number) => `${(minutes / 60) * HOUR_REM}rem`;

  return (
    <div className="grid min-w-0 grid-cols-[3rem_1fr]">
      <div className="pt-10" aria-hidden>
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
            <p className="flex h-10 items-center truncate px-2.5 text-sm font-medium">
              {person}
            </p>
            <ul
              aria-label={person}
              className="relative border-t"
              style={{
                height: rem(endMin - startMin),
                backgroundImage:
                  "linear-gradient(to bottom, transparent calc(100% - 1px), var(--border) 1px)",
                backgroundSize: `100% ${HOUR_REM}rem`,
              }}
            >
              {bookings
                .filter((booking) => booking.staff === column)
                .map((booking) => (
                  <li
                    key={booking.id}
                    className={cn(
                      "absolute inset-x-1 overflow-hidden rounded-md px-2 py-0.5 text-xs leading-tight font-medium transition-colors duration-700",
                      booking.fresh
                        ? "animate-booking-land bg-primary text-primary-foreground"
                        : "bg-accent text-accent-foreground",
                    )}
                    style={{
                      top: `calc(${rem(booking.startMin - startMin)} + 1px)`,
                      height: `calc(${rem(booking.durationMin)} - 3px)`,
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
