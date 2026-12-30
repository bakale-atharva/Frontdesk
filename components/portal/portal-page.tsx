"use client";

import { usePreloadedQuery, type Preloaded } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { BookingFlow } from "@/components/portal/booking-flow";
import { PortalTheme } from "@/components/portal/portal-theme";
import { Notice } from "@/components/workspace/workspace-gate";
import type { api } from "@/convex/_generated/api";
import { WEEKDAY_NAMES, WEEKDAY_ORDER } from "@/convex/lib/constants";
import { formatClock } from "@/lib/format";

type Page = NonNullable<FunctionReturnType<typeof api.portal.page>>;

export function PortalPage({
  preloaded,
}: {
  preloaded: Preloaded<typeof api.portal.page>;
}) {
  const page = usePreloadedQuery(preloaded);
  // Unpublished while someone has it open.
  if (page === null) {
    return (
      <Notice title="This page isn't available">
        <p>It may have moved, or it isn&apos;t taking bookings right now.</p>
      </Notice>
    );
  }
  return <PortalView page={page} />;
}

export function PortalView({ page }: { page: Page }) {
  const { business, services, staff, hours } = page;
  return (
    <PortalTheme theme={business.theme} className="flex flex-1 flex-col">
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto w-full max-w-6xl px-5 pt-14 pb-10 sm:px-8 sm:pt-24 sm:pb-14">
          <h1 className="text-4xl leading-[1.05] font-semibold tracking-tight text-balance break-words sm:text-6xl">
            {business.name}
          </h1>
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-10 px-4 py-8 sm:px-8 sm:py-12 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-16">
        <section
          aria-label={`Book your ${business.terms.booking.toLowerCase()}`}
          className="self-start rounded-[min(var(--radius),1.375rem)] border bg-card p-5 sm:p-8"
        >
          {services.length === 0 ? (
            <p className="text-muted-foreground">
              {business.name} isn&apos;t taking online bookings yet.
            </p>
          ) : (
            <BookingFlow page={page} />
          )}
        </section>
        <aside className="flex flex-col gap-10 px-1 lg:pt-2">
          <Hours hours={hours} />
          <Team title={business.terms.staffPlural} staff={staff} />
        </aside>
      </main>
      <footer className="mx-auto w-full max-w-6xl px-5 pb-10 text-sm text-muted-foreground sm:px-8">
        Bookings by Frontdesk
      </footer>
    </PortalTheme>
  );
}

function Hours({ hours }: { hours: Page["hours"] }) {
  if (hours.length === 0) return null;
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold tracking-tight">Hours</h2>
      <dl className="flex flex-col gap-2.5">
        {WEEKDAY_ORDER.map((weekday) => {
          const ranges = hours.filter((range) => range.weekday === weekday);
          return (
            <div key={weekday} className="flex justify-between gap-6">
              <dt>{WEEKDAY_NAMES[weekday]}</dt>
              <dd className="text-right text-muted-foreground tabular-nums">
                {ranges.length === 0
                  ? "Closed"
                  : ranges.map((range) => (
                      <span key={range.startMin} className="block">
                        {formatClock(range.startMin)} –{" "}
                        {formatClock(range.endMin)}
                      </span>
                    ))}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

function Team({ title, staff }: { title: string; staff: Page["staff"] }) {
  if (staff.length === 0) return null;
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <ul className="flex flex-col gap-6">
        {staff.map((person) => (
          <li key={person._id} className="flex min-w-0 flex-col gap-1">
            <p className="font-medium break-words">{person.name}</p>
            {person.title !== "" && (
              <p className="text-sm text-muted-foreground">{person.title}</p>
            )}
            {person.bio !== "" && (
              <p className="mt-1 text-sm leading-relaxed text-pretty break-words text-muted-foreground">
                {person.bio}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
