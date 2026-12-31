import { SCHEDULE_COLUMN_REM, SCHEDULE_HOUR_REM } from "@/lib/constants";
import { formatClock } from "@/lib/format";
import { cn } from "@/lib/utils";

export type BoardBooking = {
  id: string;
  staff: number;
  startMin: number;
  durationMin: number;
  title: string;
  /** Who it's for. */
  detail?: string;
  /** Drawn solid, and animated as it arrives. */
  fresh?: boolean;
  /** Already over, so drawn quietly. */
  done?: boolean;
};

export type BoardBlock = {
  staff: number;
  startMin: number;
  endMin: number;
  label?: string;
};

/** One day, with a column for each person. Bookings open when `onSelect` is set. */
export function ScheduleBoard({
  staff,
  bookings,
  startMin,
  endMin,
  blocks = [],
  nowMin,
  onSelect,
}: {
  staff: string[];
  bookings: BoardBooking[];
  startMin: number;
  endMin: number;
  /** Time nobody can book: outside working hours, or time off. */
  blocks?: BoardBlock[];
  nowMin?: number;
  onSelect?: (id: string) => void;
}) {
  const Entry = onSelect ? "button" : "div";
  const hours = Array.from(
    { length: (endMin - startMin) / 60 },
    (_, index) => startMin + index * 60,
  );
  const rem = (minutes: number) => `${(minutes / 60) * SCHEDULE_HOUR_REM}rem`;

  return (
    <div className="grid min-w-0 grid-cols-[3.75rem_1fr] sm:grid-cols-[4.75rem_1fr]">
      <div className="pt-12" aria-hidden>
        {hours.map((hour) => (
          <div
            key={hour}
            className="-mt-2 mb-2 text-xs text-muted-foreground tabular-nums"
            style={{ height: rem(60) }}
          >
            {formatClock(hour)}
          </div>
        ))}
      </div>
      <div
        className={cn("grid min-w-0", onSelect && "overflow-x-auto")}
        style={{
          gridTemplateColumns: `repeat(${staff.length}, minmax(${onSelect ? SCHEDULE_COLUMN_REM : 0}rem, 1fr))`,
        }}
      >
        {staff.map((person, column) => (
          <div key={column} className="min-w-0 border-l">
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
              {blocks
                .filter((block) => block.staff === column)
                .map((block) => (
                  <li
                    key={`${block.startMin}-${block.label ?? ""}`}
                    aria-hidden={block.label === undefined}
                    className="absolute inset-x-0 overflow-hidden bg-[color-mix(in_oklch,var(--foreground)_5%,var(--card))] px-3 py-2 text-xs text-muted-foreground"
                    style={{
                      top: rem(block.startMin - startMin),
                      height: rem(block.endMin - block.startMin),
                    }}
                  >
                    {block.label}
                  </li>
                ))}
              {bookings
                .filter((booking) => booking.staff === column)
                .map((booking) => (
                  <li
                    key={booking.id}
                    className="absolute inset-x-0.5 sm:inset-x-1.5"
                    style={{
                      top: `calc(${rem(booking.startMin - startMin)} + 2px)`,
                      height: `calc(${rem(booking.durationMin)} - 5px)`,
                    }}
                  >
                    <Entry
                      {...(onSelect && {
                        type: "button",
                        onClick: () => onSelect(booking.id),
                      })}
                      className={cn(
                        "flex size-full flex-col overflow-hidden rounded-lg px-1.5 text-left text-xs leading-tight font-medium transition-colors duration-700 sm:px-3",
                        booking.durationMin >= 45
                          ? "gap-0.5 py-2"
                          : "justify-center",
                        onSelect &&
                          "cursor-pointer outline-none duration-150 hover:ring-2 hover:ring-primary/40 focus-visible:ring-3 focus-visible:ring-ring",
                        booking.fresh
                          ? "animate-booking-land bg-primary text-primary-foreground"
                          : booking.done
                            ? "border bg-card text-muted-foreground"
                            : "bg-[color-mix(in_oklch,var(--primary)_12%,var(--card))] text-accent-foreground",
                      )}
                    >
                      <span className="block shrink-0 truncate">
                        {booking.title}
                      </span>
                      {booking.durationMin >= 45 ? (
                        <span className="block shrink-0 truncate font-normal tabular-nums opacity-85">
                          {formatClock(booking.startMin)}
                          {booking.detail && ` · ${booking.detail}`}
                        </span>
                      ) : (
                        <span className="sr-only">
                          {formatClock(booking.startMin)} {booking.detail}
                        </span>
                      )}
                    </Entry>
                  </li>
                ))}
              {nowMin !== undefined && nowMin >= startMin && nowMin < endMin && (
                <li
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 border-t-2 border-destructive"
                  style={{ top: rem(nowMin - startMin) }}
                />
              )}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
