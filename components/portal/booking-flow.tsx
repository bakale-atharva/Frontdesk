"use client";

import type { FunctionReturnType } from "convex/server";
import { useMutation, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { WeekPicker } from "@/components/portal/week-picker";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { dateStringInZone } from "@/convex/lib/availability";
import {
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_PHONE_LENGTH,
} from "@/convex/lib/constants";
import { useClock } from "@/hooks/use-clock";
import { createBookingToken } from "@/lib/booking-token";
import { errorMessage } from "@/lib/errors";
import {
  formatClockInZone,
  formatLongDateInZone,
  formatMinutes,
  formatPrice,
} from "@/lib/format";
import { cn } from "@/lib/utils";

/** Service, person, time, details: one open step at a time. */
export function BookingFlow({
  page,
}: {
  page: NonNullable<FunctionReturnType<typeof api.portal.page>>;
}) {
  const { business, services, staff } = page;
  const { terms, timezone } = business;
  const now = useClock();
  const [serviceId, setServiceId] = useState<Id<"services"> | null>(null);
  // undefined: not chosen yet. null: anyone.
  const [staffId, setStaffId] = useState<Id<"staff"> | null | undefined>();
  const [startsAt, setStartsAt] = useState<number | null>(null);
  const [from, setFrom] = useState(() => dateStringInZone(now, timezone));
  const [date, setDate] = useState<string | null>(null);

  const service = services.find((option) => option._id === serviceId);
  const people = staff.filter(
    (person) => service && person.serviceIds.includes(service._id),
  );
  const person = people.find((option) => option._id === staffId);
  // With one person there is nothing to choose.
  const chosenStaff =
    people.length === 1 ? people[0]._id : staffId === null ? null : person?._id;

  const days = useQuery(
    api.portal.slots,
    service && chosenStaff !== undefined
      ? {
          slug: business.slug,
          serviceId: service._id,
          staffId: chosenStaff,
          from,
          now,
        }
      : "skip",
  );
  // Someone else may take the chosen time while the form is being filled in.
  const loadedDay =
    startsAt === null
      ? undefined
      : days?.find((day) => day.date === dateStringInZone(startsAt, timezone));
  const taken =
    loadedDay !== undefined &&
    !loadedDay.slots.some((slot) => slot.startsAt === startsAt);

  const step = !service
    ? "service"
    : chosenStaff === undefined
      ? "staff"
      : startsAt === null
        ? "time"
        : "details";

  function pickService(id: Id<"services"> | null) {
    setServiceId(id);
    setStaffId(undefined);
    setStartsAt(null);
    setDate(null);
  }

  function pickStaff(id: Id<"staff"> | null | undefined) {
    setStaffId(id);
    setStartsAt(null);
    setDate(null);
  }

  return (
    <div className="flex flex-col divide-y">
      <Step
        title="Service"
        open={step === "service"}
        summary={
          service &&
          `${service.name}, ${formatMinutes(service.durationMin)}, ${priceLabel(service.priceMinor, business.currency)}`
        }
        onChange={() => pickService(null)}
      >
        <ul className="flex flex-col gap-2">
          {services.map((option) => (
            <li key={option._id}>
              <Choice onClick={() => pickService(option._id)}>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="font-medium break-words">{option.name}</span>
                  {option.description !== "" && (
                    <span className="text-sm leading-relaxed text-pretty break-words text-muted-foreground">
                      {option.description}
                    </span>
                  )}
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1 tabular-nums">
                  <span className="font-medium">
                    {priceLabel(option.priceMinor, business.currency)}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {formatMinutes(option.durationMin)}
                  </span>
                </span>
              </Choice>
            </li>
          ))}
        </ul>
      </Step>

      {people.length !== 1 && (
        <Step
          title={terms.staff}
          open={step === "staff"}
          summary={staffId === null ? "Anyone available" : person?.name}
          onChange={() => pickStaff(undefined)}
        >
          <ul className="flex flex-col gap-2">
            <li>
              <Choice onClick={() => pickStaff(null)}>
                <span className="flex flex-col gap-1">
                  <span className="font-medium">Anyone available</span>
                  <span className="text-sm text-muted-foreground">
                    The widest choice of times
                  </span>
                </span>
              </Choice>
            </li>
            {people.map((option) => (
              <li key={option._id}>
                <Choice onClick={() => pickStaff(option._id)}>
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="font-medium break-words">
                      {option.name}
                    </span>
                    {option.title !== "" && (
                      <span className="text-sm text-muted-foreground">
                        {option.title}
                      </span>
                    )}
                  </span>
                </Choice>
              </li>
            ))}
          </ul>
        </Step>
      )}

      <Step
        title="Date and time"
        open={step === "time"}
        summary={
          startsAt !== null &&
          `${formatLongDateInZone(startsAt, timezone)} at ${formatClockInZone(startsAt, timezone)}`
        }
        onChange={() => setStartsAt(null)}
      >
        <WeekPicker
          days={days}
          from={from}
          date={date}
          now={now}
          timeZone={timezone}
          maxAdvanceDays={business.rules.maxAdvanceDays}
          selected={startsAt}
          onWeek={(value) => {
            setFrom(value);
            setDate(null);
          }}
          onDate={setDate}
          onSelect={setStartsAt}
        />
      </Step>

      <Step title="Your details" open={step === "details"}>
        {service && chosenStaff !== undefined && startsAt !== null && (
          <DetailsForm
            // A different choice is a different booking, with its own link.
            key={`${service._id}:${chosenStaff}:${startsAt}`}
            slug={business.slug}
            serviceId={service._id}
            staffId={chosenStaff}
            startsAt={startsAt}
            taken={taken}
            bookingWord={terms.booking}
            onPickAnother={() => setStartsAt(null)}
          />
        )}
      </Step>
    </div>
  );
}

function priceLabel(priceMinor: number, currency: string) {
  return priceMinor === 0 ? "Free" : formatPrice(priceMinor, currency);
}

function Step({
  title,
  open,
  summary,
  onChange,
  children,
}: {
  title: string;
  open: boolean;
  summary?: string | false;
  onChange?: () => void;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const wasOpen = useRef(open);
  // Keyboard and screen reader users follow along to the step that opened.
  useEffect(() => {
    if (open && !wasOpen.current) {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "nearest" });
    }
    wasOpen.current = open;
  }, [open]);

  return (
    <section
      className={cn(
        "flex flex-col gap-5 py-6 first:pt-0 last:pb-0",
        !open && !summary && "text-muted-foreground",
      )}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h2
            ref={heading}
            tabIndex={-1}
            className={cn(
              "scroll-mt-6 font-semibold outline-none",
              open ? "text-xl tracking-tight" : "text-sm",
            )}
          >
            {title}
          </h2>
          {!open && summary && <p className="break-words">{summary}</p>}
        </div>
        {!open && summary && (
          <Button
            type="button"
            variant="outline"
            aria-label={`Change ${title.toLowerCase()}`}
            onClick={onChange}
          >
            Change
          </Button>
        )}
      </div>
      {open && children}
    </section>
  );
}

function Choice({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-16 w-full cursor-pointer items-center justify-between gap-5 rounded-(--radius) border px-4 py-3.5 text-left transition-colors outline-none hover:border-border-strong hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring @2xl:px-5"
    >
      {children}
    </button>
  );
}

function DetailsForm({
  slug,
  serviceId,
  staffId,
  startsAt,
  taken,
  bookingWord,
  onPickAnother,
}: {
  slug: string;
  serviceId: Id<"services">;
  staffId: Id<"staff"> | null;
  startsAt: number;
  taken: boolean;
  bookingWord: string;
  onPickAnother: () => void;
}) {
  const router = useRouter();
  const book = useMutation(api.portal.book);
  // The same token goes with every retry, so a retry can't book twice.
  const [token] = useState(createBookingToken);
  const [customer, setCustomer] = useState<Doc<"bookings">["customer"]>({
    name: "",
    email: "",
    phone: "",
    note: "",
  });
  const [status, setStatus] = useState<"idle" | "saving" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (status !== "idle") return;
    setStatus("saving");
    setError(null);
    try {
      await book({ slug, serviceId, staffId, startsAt, customer, token });
      setStatus("done");
      router.replace(`/b/${slug}/booking/${token}`);
    } catch (failure) {
      setError(errorMessage(failure));
      setStatus("idle");
    }
  }

  const set = (key: keyof typeof customer) => (value: string) =>
    setCustomer((current) => ({ ...current, [key]: value }));

  // Our own booking takes the slot too, so stop watching once it's sent.
  if (taken && status === "idle") {
    return (
      <div role="alert" className="flex flex-col items-start gap-4">
        <p>That time was just taken. Please pick another one.</p>
        <Button type="button" onClick={onPickAnother}>
          See other times
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit}>
      <FieldGroup className="gap-6">
        <div className="grid gap-6 @2xl:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="customer-name">Name</FieldLabel>
            <Input
              id="customer-name"
              autoComplete="name"
              required
              maxLength={MAX_NAME_LENGTH}
              value={customer.name}
              onChange={(event) => set("name")(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="customer-email">Email</FieldLabel>
            <Input
              id="customer-email"
              type="email"
              autoComplete="email"
              required
              maxLength={MAX_EMAIL_LENGTH}
              value={customer.email}
              onChange={(event) => set("email")(event.target.value)}
            />
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="customer-phone">Phone (optional)</FieldLabel>
          <Input
            id="customer-phone"
            type="tel"
            autoComplete="tel"
            maxLength={MAX_PHONE_LENGTH}
            value={customer.phone}
            onChange={(event) => set("phone")(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="customer-note">Note (optional)</FieldLabel>
          <Textarea
            id="customer-note"
            maxLength={MAX_NOTE_LENGTH}
            value={customer.note}
            onChange={(event) => set("note")(event.target.value)}
          />
          <FieldDescription>
            Only share what helps them prepare for your visit.
          </FieldDescription>
        </Field>
        {error && <FieldError>{error}</FieldError>}
        <Button
          type="submit"
          size="lg"
          disabled={status !== "idle"}
          className="w-full border-border-strong @2xl:w-auto @2xl:self-start"
        >
          {status === "idle" ? `Confirm ${bookingWord.toLowerCase()}` : "Confirming…"}
        </Button>
      </FieldGroup>
    </form>
  );
}
