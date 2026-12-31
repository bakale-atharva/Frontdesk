"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { toast } from "sonner";
import type { DashboardBooking } from "@/components/dashboard/booking-row";
import { WeekPicker } from "@/components/portal/week-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace } from "@/components/workspace/workspace-gate";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { dateStringInZone } from "@/convex/lib/availability";
import { useClock } from "@/hooks/use-clock";
import { SOURCE_LABELS, STATUS_LABELS } from "@/lib/constants";
import { errorMessage } from "@/lib/errors";
import {
  formatClockInZone,
  formatDateTimeInZone,
  formatLongDateInZone,
  formatPrice,
} from "@/lib/format";

/** One details panel for a page: render `sheet`, call `openBooking`. */
export function useBookingSheet() {
  const [shown, setShown] = useState<{
    id: Id<"bookings">;
    open: boolean;
  } | null>(null);
  return {
    openBooking: (id: Id<"bookings">) => setShown({ id, open: true }),
    sheet: shown && (
      <Sheet
        open={shown.open}
        onOpenChange={(open) => setShown({ ...shown, open })}
      >
        <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
          <BookingDetails key={shown.id} bookingId={shown.id} />
        </SheetContent>
      </Sheet>
    ),
  };
}

function BookingDetails({ bookingId }: { bookingId: Id<"bookings"> }) {
  const { business } = useWorkspace();
  const { timezone, terms } = business;
  const booking = useQuery(api.bookings.get, { bookingId });
  const setStatus = useMutation(api.bookings.setStatus);
  const now = useClock();
  const [open, setOpen] = useState<"move" | "cancel" | null>(null);
  const [saving, setSaving] = useState(false);

  if (booking === undefined) {
    return (
      <SheetHeader className="gap-3 p-6 sm:p-8">
        <SheetTitle className="text-2xl">Loading…</SheetTitle>
        <Skeleton className="h-64 w-full rounded-2xl" />
      </SheetHeader>
    );
  }

  const word = terms.booking.toLowerCase();
  const { customer, status } = booking;
  const started = booking.startsAt <= now;
  const details = [
    { label: terms.staff, value: booking.staffName },
    {
      label: "Price",
      value:
        booking.priceMinor === 0
          ? "Free"
          : formatPrice(booking.priceMinor, booking.currency),
    },
    { label: "Email", value: customer.email, href: `mailto:${customer.email}` },
    ...(customer.phone === ""
      ? []
      : [
          {
            label: "Phone",
            value: customer.phone,
            href: `tel:${customer.phone.replace(/[^\d+]/g, "")}`,
          },
        ]),
    { label: "Booked through", value: SOURCE_LABELS[booking.source] },
    {
      label: "Booked on",
      value: formatDateTimeInZone(booking._creationTime, timezone),
    },
  ];

  async function change(next: DashboardBooking["status"]) {
    setSaving(true);
    try {
      await setStatus({ bookingId, status: next });
      toast.success(
        next === "confirmed"
          ? "Status cleared"
          : `Marked as ${STATUS_LABELS[next].toLowerCase()}`,
      );
      setOpen(null);
    } catch (cause) {
      toast.error(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-7 p-6 sm:p-8">
      <SheetHeader className="gap-2 p-0 pr-10">
        {status !== "confirmed" && (
          <Badge variant="outline" className="mb-1">
            {STATUS_LABELS[status]}
          </Badge>
        )}
        <SheetTitle className="text-2xl leading-tight font-semibold tracking-tight break-words">
          {customer.name}
        </SheetTitle>
        <SheetDescription className="text-base text-pretty">
          {booking.serviceName}, {formatLongDateInZone(booking.startsAt, timezone)},{" "}
          {formatClockInZone(booking.startsAt, timezone)} to{" "}
          {formatClockInZone(booking.endsAt, timezone)}
        </SheetDescription>
      </SheetHeader>

      {customer.note !== "" && (
        <div className="rounded-2xl bg-accent p-5 text-accent-foreground">
          <h3 className="text-sm font-medium">Note from {customer.name}</h3>
          <p className="mt-1.5 leading-relaxed break-words whitespace-pre-line">
            {customer.note}
          </p>
        </div>
      )}

      <dl className="border-y">
        {details.map(({ label, value, href }) => (
          <div
            key={label}
            className="flex items-baseline justify-between gap-6 border-b py-3.5 last:border-b-0"
          >
            <dt className="shrink-0 text-muted-foreground">{label}</dt>
            <dd className="min-w-0 text-right font-medium break-words">
              {href ? (
                <a
                  href={href}
                  className="underline decoration-border-strong underline-offset-4 hover:decoration-foreground"
                >
                  {value}
                </a>
              ) : (
                value
              )}
            </dd>
          </div>
        ))}
      </dl>

      {status === "confirmed" && open === null && (
        <div className="flex flex-wrap gap-3">
          {started && (
            <>
              <Button disabled={saving} onClick={() => change("completed")}>
                Mark completed
              </Button>
              <Button
                variant="outline"
                disabled={saving}
                onClick={() => change("no_show")}
              >
                No-show
              </Button>
            </>
          )}
          <Button
            variant="outline"
            disabled={saving}
            onClick={() => setOpen("move")}
          >
            Reschedule
          </Button>
          <Button
            variant="destructive"
            disabled={saving}
            onClick={() => setOpen("cancel")}
          >
            Cancel {word}
          </Button>
        </div>
      )}
      {status === "confirmed" && open === "move" && (
        <MoveBooking booking={booking} now={now} onDone={() => setOpen(null)} />
      )}
      {status === "confirmed" && open === "cancel" && (
        <section className="flex flex-col gap-4">
          <div>
            <h3 className="text-lg font-semibold tracking-tight">
              Cancel this {word}?
            </h3>
            <p className="mt-1 leading-relaxed text-muted-foreground">
              The time opens up for someone else, and you can&apos;t undo it. We
              don&apos;t send an email, so let {customer.name} know yourself.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="destructive"
              disabled={saving}
              onClick={() => change("cancelled")}
            >
              Yes, cancel it
            </Button>
            <Button variant="outline" onClick={() => setOpen(null)}>
              Keep it
            </Button>
          </div>
        </section>
      )}
      {(status === "completed" || status === "no_show") && (
        <Button
          variant="outline"
          className="self-start"
          disabled={saving}
          onClick={() => change("confirmed")}
        >
          Undo {STATUS_LABELS[status].toLowerCase()}
        </Button>
      )}
    </div>
  );
}

function MoveBooking({
  booking,
  now,
  onDone,
}: {
  booking: DashboardBooking;
  now: number;
  onDone: () => void;
}) {
  const { business } = useWorkspace();
  const { timezone, rules } = business;
  const [from, setFrom] = useState(() =>
    dateStringInZone(Math.max(now, booking.startsAt), timezone),
  );
  const [date, setDate] = useState<string | null>(null);
  const [startsAt, setStartsAt] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const days = useQuery(api.bookings.moveSlots, {
    bookingId: booking._id,
    from,
    now,
  });
  const reschedule = useMutation(api.bookings.reschedule);

  async function save() {
    if (startsAt === null) return;
    setSaving(true);
    setError(null);
    try {
      await reschedule({ bookingId: booking._id, startsAt });
      toast.success("Moved");
      onDone();
    } catch (cause) {
      setError(errorMessage(cause));
      setStartsAt(null);
      setSaving(false);
    }
  }

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h3 className="text-lg font-semibold tracking-tight">
          Pick a new time
        </h3>
        <p className="mt-1 leading-relaxed text-muted-foreground">
          These are the times {booking.staffName} is free under your booking
          rules. Let {booking.customer.name} know about the change yourself.
        </p>
      </div>
      <WeekPicker
        days={days}
        from={from}
        date={date}
        now={now}
        timeZone={timezone}
        maxAdvanceDays={rules.maxAdvanceDays}
        selected={startsAt}
        onWeek={(value) => {
          setFrom(value);
          setDate(null);
          setStartsAt(null);
        }}
        onDate={(value) => {
          setDate(value);
          setStartsAt(null);
        }}
        onSelect={setStartsAt}
      />
      {error && <FieldError>{error}</FieldError>}
      <div className="flex flex-wrap gap-3">
        <Button disabled={startsAt === null || saving} onClick={save}>
          {startsAt === null
            ? "Pick a time"
            : `Move to ${formatDateTimeInZone(startsAt, timezone)}`}
        </Button>
        <Button variant="outline" onClick={onDone}>
          Keep the current time
        </Button>
      </div>
    </section>
  );
}
