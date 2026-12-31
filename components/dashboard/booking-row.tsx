"use client";

import type { FunctionReturnType } from "convex/server";
import { Badge } from "@/components/ui/badge";
import type { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { STATUS_LABELS } from "@/lib/constants";
import { formatClockInZone, formatDateOnlyInZone } from "@/lib/format";
import { cn } from "@/lib/utils";

export type DashboardBooking = FunctionReturnType<typeof api.bookings.get>;

export function BookingRow({
  booking,
  timeZone,
  showDate = false,
  onOpen,
}: {
  booking: DashboardBooking;
  timeZone: string;
  showDate?: boolean;
  onOpen: (id: Id<"bookings">) => void;
}) {
  return (
    <li className="border-b last:border-b-0">
      <button
        type="button"
        onClick={() => onOpen(booking._id)}
        className="-mx-3 flex min-h-16 w-[calc(100%+1.5rem)] cursor-pointer items-center gap-4 rounded-xl px-3 py-3 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
      >
        <span className="w-22 shrink-0 text-sm tabular-nums">
          {showDate && (
            <span className="block text-muted-foreground">
              {formatDateOnlyInZone(booking.startsAt, timeZone).split(",")[0]}
            </span>
          )}
          <span
            className={cn(
              "block font-medium",
              booking.status === "cancelled" && "line-through",
            )}
          >
            {formatClockInZone(booking.startsAt, timeZone)}
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">
            {booking.customer.name}
          </span>
          <span className="block truncate text-sm text-muted-foreground">
            {booking.serviceName} with {booking.staffName}
          </span>
        </span>
        {booking.status !== "confirmed" && (
          <Badge variant="outline">{STATUS_LABELS[booking.status]}</Badge>
        )}
      </button>
    </li>
  );
}
