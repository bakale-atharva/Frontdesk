"use client";

import { usePreloadedQuery, type Preloaded } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import Image from "next/image";
import type { ReactNode } from "react";
import { BookingChoice } from "@/components/portal/booking-choice";
import { BookingFlow } from "@/components/portal/booking-flow";
import { PortalTheme } from "@/components/portal/portal-theme";
import { Notice } from "@/components/workspace/workspace-gate";
import type { api } from "@/convex/_generated/api";
import type { Content } from "@/convex/lib/brand";
import { WEEKDAY_NAMES, WEEKDAY_ORDER } from "@/convex/lib/constants";
import { formatClock, phoneLink } from "@/lib/format";
import { cn } from "@/lib/utils";

export type Page = NonNullable<FunctionReturnType<typeof api.portal.page>>;

export function PortalPage({
  preloaded,
  hasChat,
}: {
  preloaded: Preloaded<typeof api.portal.page>;
  hasChat: boolean;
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
  return (
    <PortalView
      page={page}
      booking={<BookingChoice page={page} hasChat={hasChat} />}
    />
  );
}

/** Also the dashboard's preview, which never opens the chat. */
export function PortalView({
  page,
  booking = <BookingFlow page={page} />,
}: {
  page: Page;
  booking?: ReactNode;
}) {
  const { business, logoUrl, coverUrl, services, staff, hours } = page;
  const { content } = business;
  return (
    <PortalTheme theme={business.theme} className="flex flex-1 flex-col">
      {coverUrl && (
        <Image
          src={coverUrl}
          alt=""
          width={1600}
          height={600}
          preload
          sizes="100vw"
          className="h-44 w-full bg-muted object-cover @2xl:h-72 @5xl:h-96"
        />
      )}
      <header className="bg-primary text-primary-foreground">
        <div
          className={cn(
            "mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 pb-10 @2xl:px-8 @2xl:pb-14",
            coverUrl ? "pt-8 @2xl:pt-12" : "pt-14 @2xl:pt-24",
          )}
        >
          {logoUrl && (
            <Image
              src={logoUrl}
              alt=""
              width={96}
              height={96}
              className="size-20 rounded-[min(var(--radius),1.375rem)] bg-card object-contain @2xl:size-24"
            />
          )}
          <div className="flex flex-col gap-4">
            <h1 className="text-4xl leading-[1.05] font-semibold tracking-tight text-balance break-words @2xl:text-6xl">
              {business.name}
            </h1>
            {content.tagline !== "" && (
              <p className="max-w-[45ch] text-lg text-pretty break-words @2xl:text-xl">
                {content.tagline}
              </p>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-10 px-4 py-8 @2xl:px-8 @2xl:py-12 @5xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] @5xl:gap-16">
        <section
          aria-label={`Book your ${business.terms.booking.toLowerCase()}`}
          className="self-start rounded-[min(var(--radius),1.375rem)] border bg-card p-5 @2xl:p-8"
        >
          {services.length === 0 ? (
            <p className="text-muted-foreground">
              {business.name} isn&apos;t taking online bookings yet.
            </p>
          ) : (
            booking
          )}
        </section>
        <aside className="flex flex-col gap-10 px-1 @5xl:pt-2">
          {content.about !== "" && (
            <section className="flex flex-col gap-4">
              <h2 className="text-lg font-semibold tracking-tight">About</h2>
              <p className="leading-relaxed text-pretty break-words whitespace-pre-line">
                {content.about}
              </p>
            </section>
          )}
          <Contact content={content} />
          <Hours hours={hours} />
          <Team title={business.terms.staffPlural} staff={staff} />
        </aside>
      </main>
      <footer className="mx-auto w-full max-w-6xl px-5 pb-10 text-sm text-muted-foreground @2xl:px-8">
        Bookings by Frontdesk
      </footer>
    </PortalTheme>
  );
}

function Contact({ content }: { content: Content }) {
  const { phone, email, address } = content;
  if (phone === "" && email === "" && address === "") return null;
  const link =
    "self-start underline decoration-border-strong underline-offset-4 break-all hover:decoration-current";
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold tracking-tight">Contact</h2>
      <address className="flex flex-col gap-2.5 not-italic">
        {phone !== "" && (
          <a href={phoneLink(phone)} className={link}>
            {phone}
          </a>
        )}
        {email !== "" && (
          <a href={`mailto:${email}`} className={link}>
            {email}
          </a>
        )}
        {address !== "" && (
          <p className="break-words whitespace-pre-line">{address}</p>
        )}
      </address>
    </section>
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
