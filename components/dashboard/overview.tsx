"use client";

import { useQuery } from "convex/react";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { BookingRow } from "@/components/dashboard/booking-row";
import { useBookingSheet } from "@/components/dashboard/booking-sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace } from "@/components/workspace/workspace-gate";
import { api } from "@/convex/_generated/api";
import { SLOT_DAYS, SOURCE_SPLIT_DAYS } from "@/convex/lib/constants";
import { useClock } from "@/hooks/use-clock";
import { SOURCE_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function Overview() {
  const { business } = useWorkspace();
  const { name, slug, published, terms, timezone } = business;
  const now = useClock();
  const overview = useQuery(api.bookings.overview, { now });
  const steps = useSetupSteps();
  const { openBooking, sheet } = useBookingSheet();
  const plural = terms.bookingPlural.toLowerCase();
  const unfinished = steps?.some((step) => !step.done) ?? false;
  const left = overview?.today.filter(
    (booking) => booking.status === "confirmed" && booking.endsAt > now,
  ).length;

  function copyLink() {
    navigator.clipboard.writeText(`${window.location.origin}/b/${slug}`).then(
      () => toast.success("Link copied"),
      () => toast.error("Your browser blocked copying."),
    );
  }

  return (
    <>
      <header className="stage flex flex-col gap-10 rounded-3xl px-6 py-8 sm:p-10 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="flex w-fit items-center gap-2.5 rounded-full bg-white/15 px-4 py-2 text-sm font-medium">
            <span
              aria-hidden
              className={cn(
                "size-2 rounded-full",
                published ? "bg-white" : "border border-white",
              )}
            />
            {published ? "Published" : "Not published"}
          </p>
          <h1 className="mt-8 text-4xl leading-tight font-semibold tracking-tight break-words sm:text-5xl">
            {name}
          </h1>
          <p className="mt-3 font-mono text-sm break-all">/b/{slug}</p>
        </div>
        {published && (
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link
              href={`/b/${slug}`}
              target="_blank"
              className={cn(
                buttonVariants({ size: "lg" }),
                "bg-white text-stage hover:bg-white/90 focus-visible:ring-white/60",
              )}
            >
              Open booking page
              <ArrowUpRight aria-hidden />
            </Link>
            <Button
              size="lg"
              className="bg-white/15 text-white hover:bg-white/25 focus-visible:ring-white/60"
              onClick={copyLink}
            >
              <Copy aria-hidden />
              Copy link
            </Button>
          </div>
        )}
      </header>

      {steps !== undefined && unfinished && <SetupChecklist steps={steps} />}

      <div className="grid items-start gap-8 lg:gap-10 xl:grid-cols-[1.5fr_1fr]">
        <Card
          title="Today"
          aside={
            left !== undefined &&
            overview?.today.length !== 0 && (
              <p className="text-sm text-muted-foreground">
                {left} still to come
              </p>
            )
          }
        >
          {overview === undefined ? (
            <Skeleton className="h-48 w-full rounded-2xl" />
          ) : overview.today.length === 0 ? (
            <p className="text-muted-foreground">No {plural} today.</p>
          ) : (
            <ul>
              {overview.today.map((booking) => (
                <BookingRow
                  key={booking._id}
                  booking={booking}
                  timeZone={timezone}
                  onOpen={openBooking}
                />
              ))}
            </ul>
          )}
          <Link
            href="/dashboard/schedule"
            className={cn(buttonVariants({ variant: "outline" }), "self-start")}
          >
            Open the schedule
          </Link>
        </Card>
        <div className="flex min-w-0 flex-col gap-8 lg:gap-10">
          <Card title={`Next ${SLOT_DAYS} days`}>
            {overview === undefined ? (
              <Skeleton className="h-32 w-full rounded-2xl" />
            ) : overview.upcoming.length === 0 ? (
              <p className="text-muted-foreground">Nothing booked yet.</p>
            ) : (
              <>
                <ul>
                  {overview.upcoming.slice(0, 5).map((booking) => (
                    <BookingRow
                      key={booking._id}
                      booking={booking}
                      timeZone={timezone}
                      showDate
                      onOpen={openBooking}
                    />
                  ))}
                </ul>
                {overview.upcoming.length > 5 && (
                  <p className="text-sm text-muted-foreground">
                    And {overview.upcoming.length - 5} more on the schedule.
                  </p>
                )}
              </>
            )}
          </Card>
          <Card title="Where bookings came from">
            {overview === undefined ? (
              <Skeleton className="h-24 w-full rounded-2xl" />
            ) : (
              <SourceSplit {...overview.sources} />
            )}
          </Card>
          <UpgradePrompt now={now} />
        </div>
      </div>
      {sheet}
    </>
  );
}

function Card({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-5 rounded-3xl border bg-card p-6 sm:p-8">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function SourceSplit({
  portal,
  agent,
  capped,
}: {
  portal: number;
  agent: number;
  capped: boolean;
}) {
  const total = portal + agent;
  return (
    <>
      <dl className="grid grid-cols-2 gap-6">
        {[
          { label: SOURCE_LABELS.portal, count: portal, dot: "bg-primary" },
          { label: SOURCE_LABELS.agent, count: agent, dot: "bg-primary/35" },
        ].map(({ label, count, dot }) => (
          <div key={label} className="flex flex-col-reverse gap-1">
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              <span aria-hidden className={cn("size-2 rounded-full", dot)} />
              {label}
            </dt>
            <dd className="text-3xl font-semibold tracking-tight tabular-nums">
              {count}
            </dd>
          </div>
        ))}
      </dl>
      {total > 0 && (
        <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">
          <span className="bg-primary" style={{ flexGrow: portal }} />
          <span className="bg-primary/35" style={{ flexGrow: agent }} />
        </div>
      )}
      <p className="text-sm text-muted-foreground">
        {capped
          ? `The latest ${total} bookings, including any cancelled since.`
          : `Booked in the last ${SOURCE_SPLIT_DAYS} days, including any cancelled since.`}
      </p>
    </>
  );
}

/** Shown to admins of businesses without the booking agent. */
function UpgradePrompt({ now }: { now: number }) {
  const { isAdmin } = useWorkspace();
  const plan = useQuery(api.billing.current, { now });
  if (!isAdmin || plan === undefined || plan.agentBooking) return null;
  return (
    <Card title="Let customers book by chat">
      <p className="text-pretty text-muted-foreground">
        With Pro, an agent on your booking page answers customers, finds a time
        and books it.
      </p>
      <Link
        href="/dashboard/billing"
        className={cn(buttonVariants({ variant: "outline" }), "self-start")}
      >
        See Pro
      </Link>
    </Card>
  );
}

/** undefined while loading. */
function useSetupSteps() {
  const { business } = useWorkspace();
  const services = useQuery(api.services.list);
  const team = useQuery(api.team.list);
  const availability = useQuery(api.availability.list);
  if (!services || !team || !availability) return undefined;
  const { terms } = business;
  const active = new Set(
    services.filter((service) => service.active).map((service) => service._id),
  );
  const bookable = team.staff.filter(
    (person) =>
      person.active &&
      team.assignments.some(
        (row) => row.staffId === person._id && active.has(row.serviceId),
      ),
  );
  return [
    {
      title: "Add a service",
      text: "What customers can book, how long it takes and what it costs.",
      href: "/dashboard/services",
      done: active.size > 0,
    },
    {
      title: `Add a ${terms.staff.toLowerCase()}`,
      text: "Choose which services they offer.",
      href: "/dashboard/team",
      done: bookable.length > 0,
    },
    {
      title: "Set working hours",
      text: "Customers only see times inside them.",
      href: "/dashboard/availability",
      done: bookable.some((person) =>
        availability.weeklyHours.some((range) => range.staffId === person._id),
      ),
    },
    {
      title: "Publish your page",
      text: "Your booking page opens to everyone with the link.",
      href: "/dashboard/settings",
      done: business.published,
    },
  ];
}

function SetupChecklist({
  steps,
}: {
  steps: NonNullable<ReturnType<typeof useSetupSteps>>;
}) {
  const { isAdmin } = useWorkspace();
  const done = steps.filter((step) => step.done).length;
  const next = steps.find((step) => !step.done);
  return (
    <section className="grid gap-8 rounded-3xl border bg-card p-6 sm:p-10 lg:grid-cols-[1fr_1.8fr] lg:gap-16">
      <div className="flex flex-col gap-2.5">
        <h2 className="text-lg font-semibold tracking-tight">
          Get ready for bookings
        </h2>
        <p className="text-sm leading-relaxed text-pretty text-muted-foreground">
          {done} of {steps.length} done.
          {!isAdmin && " An admin can finish the rest."}
        </p>
      </div>
      <ol className="flex flex-col">
        {steps.map((step, index) => (
          <li
            key={step.title}
            className="flex items-center gap-4 border-b py-4 first:pt-0 last:border-b-0 last:pb-0"
          >
            <span
              aria-hidden
              className={cn(
                "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-medium",
                step.done
                  ? "bg-primary text-primary-foreground"
                  : "border border-border-strong",
              )}
            >
              {step.done ? <Check className="size-4" /> : index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-medium">
                {step.title}
                {step.done && <span className="sr-only"> (done)</span>}
              </h3>
              {!step.done && (
                <p className="mt-0.5 text-sm text-pretty text-muted-foreground">
                  {step.text}
                </p>
              )}
            </div>
            {isAdmin && !step.done && (
              <Link
                href={step.href}
                aria-label={step.title}
                className={cn(
                  buttonVariants({
                    variant: step === next ? "default" : "outline",
                  }),
                  "shrink-0",
                )}
              >
                {step === next ? "Start" : "Open"}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
