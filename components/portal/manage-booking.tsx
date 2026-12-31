"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { CalendarPlus, Copy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PortalTheme } from "@/components/portal/portal-theme";
import { WeekPicker } from "@/components/portal/week-picker";
import { Button, buttonVariants } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/workspace/workspace-gate";
import { api } from "@/convex/_generated/api";
import { dateStringInZone } from "@/convex/lib/availability";
import { MINUTE_MS } from "@/convex/lib/constants";
import { useClock } from "@/hooks/use-clock";
import { useVisitorTimeZone } from "@/hooks/use-visitor-time-zone";
import { calendarEvent } from "@/lib/calendar";
import { BOOKING_HEADINGS } from "@/lib/constants";
import { errorMessage } from "@/lib/errors";
import {
  formatClockInZone,
  formatDateTimeInZone,
  formatLongDateInZone,
  formatMinutes,
  formatPrice,
} from "@/lib/format";
import { cn } from "@/lib/utils";

type Found = NonNullable<FunctionReturnType<typeof api.portal.booking>>;

export function ManageBooking({ slug, token }: { slug: string; token: string }) {
  const found = useQuery(api.portal.booking, { slug, token });
  if (found === undefined) {
    return (
      <p role="status" className="m-auto px-5 py-20 text-muted-foreground">
        Loading your booking…
      </p>
    );
  }
  if (found === null) {
    return (
      <Notice title="We couldn't find that booking">
        <p>
          Check that you copied the whole link. It&apos;s the only way to open a
          booking.
        </p>
      </Notice>
    );
  }
  return <BookingDetails found={found} slug={slug} token={token} />;
}

export function BookingDetails({
  found,
  slug,
  token,
}: {
  found: Found;
  slug: string;
  token: string;
}) {
  const { business, booking } = found;
  const { terms, timezone, rules } = business;
  const now = useClock();
  const zone = useVisitorTimeZone(timezone);
  const [open, setOpen] = useState<"move" | "cancel" | null>(null);
  const startsLocal = formatDateTimeInZone(booking.startsAt, timezone);
  const startsYours = formatDateTimeInZone(booking.startsAt, zone);
  const contact = [business.content.phone, business.content.email]
    .filter((value) => value !== "")
    .join(" or ");
  const confirmed = booking.status === "confirmed";
  const canChange =
    confirmed && now <= booking.startsAt - rules.changeCutoffMin * MINUTE_MS;
  const details = [
    ["With", booking.staffName],
    ["Length", formatMinutes((booking.endsAt - booking.startsAt) / MINUTE_MS)],
    [
      "Price",
      booking.priceMinor === 0
        ? "Free"
        : formatPrice(booking.priceMinor, booking.currency),
    ],
    ["Booked for", `${booking.customer.name}, ${booking.customer.email}`],
  ];

  function addToCalendar() {
    const file = new Blob(
      [
        calendarEvent({
          title: `${booking.serviceName} at ${business.name}`,
          description: `With ${booking.staffName}. View or change it: ${window.location.href}`,
          startsAt: booking.startsAt,
          endsAt: booking.endsAt,
        }),
      ],
      { type: "text/calendar" },
    );
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug}-booking.ics`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <PortalTheme theme={business.theme} className="flex flex-1 flex-col">
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto w-full max-w-3xl px-5 py-5 @2xl:px-8">
          <Link
            href={`/b/${slug}`}
            className="font-semibold break-words underline-offset-4 hover:underline"
          >
            {business.name}
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-10 @2xl:px-8 @2xl:py-16">
        <div className="flex flex-col gap-3 px-1">
          <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance @2xl:text-5xl">
            {BOOKING_HEADINGS[booking.status].replace("{booking}", terms.booking.toLowerCase())}
          </h1>
          <p
            className={cn(
              "text-lg text-pretty",
              booking.status === "cancelled" && "line-through",
            )}
          >
            {booking.serviceName}, {formatLongDateInZone(booking.startsAt, timezone)}{" "}
            at {formatClockInZone(booking.startsAt, timezone)}
          </p>
          <p className="text-sm text-muted-foreground">
            {startsLocal === startsYours
              ? `Time in ${timezone.replaceAll("_", " ")}`
              : `${timezone.replaceAll("_", " ")} time. That's ${startsYours} for you.`}
          </p>
        </div>

        {confirmed && <SaveLink path={`/b/${slug}/booking/${token}`} />}

        <dl className="rounded-[min(var(--radius),1.375rem)] border bg-card px-5 @2xl:px-8">
          {details.map(([label, value]) => (
            <div
              key={label}
              className="flex items-baseline justify-between gap-6 border-b py-4 last:border-b-0"
            >
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="min-w-0 text-right font-medium break-words">
                {value}
              </dd>
            </div>
          ))}
        </dl>

        {confirmed && open === null && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-3">
              <Button type="button" variant="outline" size="lg" onClick={addToCalendar}>
                <CalendarPlus aria-hidden />
                Add to calendar
              </Button>
              {canChange && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={() => setOpen("move")}
                  >
                    Reschedule
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="lg"
                    onClick={() => setOpen("cancel")}
                  >
                    Cancel {terms.booking.toLowerCase()}
                  </Button>
                </>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {canChange
                ? rules.changeCutoffMin === 0
                  ? "You can change this until it starts."
                  : `You can change this until ${formatMinutes(rules.changeCutoffMin)} before it starts.`
                : `It's too late to change this online. Please contact ${business.name}${contact === "" ? "" : `: ${contact}`}.`}
            </p>
          </div>
        )}
        {canChange && open === "move" && (
          <Reschedule
            found={found}
            slug={slug}
            token={token}
            now={now}
            onDone={() => setOpen(null)}
          />
        )}
        {canChange && open === "cancel" && (
          <CancelBooking
            slug={slug}
            token={token}
            word={terms.booking.toLowerCase()}
            onDone={() => setOpen(null)}
          />
        )}
        {!confirmed && (
          <Link
            href={`/b/${slug}`}
            className={cn(
              buttonVariants({ size: "lg" }),
              "self-start rounded-(--radius) border-border-strong",
            )}
          >
            Book again
          </Link>
        )}
      </main>
    </PortalTheme>
  );
}

function SaveLink({ path }: { path: string }) {
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const [link] = useState(() =>
    typeof window === "undefined" ? path : `${window.location.origin}${path}`,
  );
  return (
    <section className="flex flex-col gap-4 rounded-[min(var(--radius),1.375rem)] bg-accent p-5 text-accent-foreground @2xl:p-8">
      <div className="flex flex-col gap-1.5">
        <h2 className="text-lg font-semibold tracking-tight">Save this link</h2>
        <p className="leading-relaxed text-pretty">
          We don&apos;t send an email. This private link is the only way back to
          your booking, so keep it and don&apos;t share it.
        </p>
      </div>
      <div className="flex flex-col gap-3 @2xl:flex-row">
        <Input
          readOnly
          aria-label="Your private link"
          value={link}
          onFocus={(event) => event.target.select()}
          className="bg-card text-card-foreground"
        />
        <Button
          type="button"
          size="lg"
          className="border-border-strong"
          onClick={() =>
            navigator.clipboard.writeText(link).then(
              () => setCopied("yes"),
              () => setCopied("failed"),
            )
          }
        >
          <Copy aria-hidden />
          Copy link
        </Button>
      </div>
      <p role="status" className="min-h-5 text-sm">
        {copied === "yes" && "Link copied."}
        {copied === "failed" &&
          "Your browser blocked copying. Select the link and copy it yourself."}
      </p>
    </section>
  );
}

function Reschedule({
  found,
  slug,
  token,
  now,
  onDone,
}: {
  found: Found;
  slug: string;
  token: string;
  now: number;
  onDone: () => void;
}) {
  const { business } = found;
  const [from, setFrom] = useState(() =>
    dateStringInZone(now, business.timezone),
  );
  const [date, setDate] = useState<string | null>(null);
  const [startsAt, setStartsAt] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const days = useQuery(api.portal.moveSlots, { slug, token, from, now });
  const reschedule = useMutation(api.portal.reschedule);

  async function save() {
    if (startsAt === null) return;
    setSaving(true);
    setError(null);
    try {
      await reschedule({ slug, token, startsAt });
      onDone();
    } catch (failure) {
      setError(errorMessage(failure));
      setStartsAt(null);
      setSaving(false);
    }
  }

  return (
    <section className="flex flex-col gap-6 rounded-[min(var(--radius),1.375rem)] border bg-card p-5 @2xl:p-8">
      <h2 className="text-xl font-semibold tracking-tight">Pick a new time</h2>
      <WeekPicker
        days={days}
        from={from}
        date={date}
        now={now}
        timeZone={business.timezone}
        maxAdvanceDays={business.rules.maxAdvanceDays}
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
        <Button
          type="button"
          size="lg"
          className="border-border-strong"
          disabled={startsAt === null || saving}
          onClick={save}
        >
          {startsAt === null
            ? "Pick a time"
            : `Move to ${formatDateTimeInZone(startsAt, business.timezone)}`}
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={onDone}>
          Keep the current time
        </Button>
      </div>
    </section>
  );
}

function CancelBooking({
  slug,
  token,
  word,
  onDone,
}: {
  slug: string;
  token: string;
  word: string;
  onDone: () => void;
}) {
  const cancel = useMutation(api.portal.cancel);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setSaving(true);
    try {
      await cancel({ slug, token });
      onDone();
    } catch (failure) {
      setError(errorMessage(failure));
      setSaving(false);
    }
  }

  return (
    <section className="flex flex-col gap-5 rounded-[min(var(--radius),1.375rem)] border bg-card p-5 @2xl:p-8">
      <div className="flex flex-col gap-1.5">
        <h2 className="text-xl font-semibold tracking-tight">
          Cancel this {word}?
        </h2>
        <p className="text-muted-foreground">
          Your time opens up for someone else straight away. You can&apos;t undo
          this.
        </p>
      </div>
      {error && <FieldError>{error}</FieldError>}
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="destructive"
          size="lg"
          disabled={saving}
          onClick={confirm}
        >
          Yes, cancel it
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={onDone}>
          Keep it
        </Button>
      </div>
    </section>
  );
}
