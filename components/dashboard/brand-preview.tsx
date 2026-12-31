"use client";

import { useState } from "react";
import { BookingDetails } from "@/components/portal/manage-booking";
import { PortalView, type Page } from "@/components/portal/portal-page";
import { Button } from "@/components/ui/button";
import { DAY_MS, HOUR_MS, MINUTE_MS } from "@/convex/lib/constants";
import { useClock } from "@/hooks/use-clock";

/** The customer's own pages, drawn with changes that aren't saved yet. */
export function BrandPreview({ page }: { page: Page }) {
  const [shown, setShown] = useState<"page" | "booked">("page");
  return (
    <section
      aria-label="Preview"
      className="flex min-w-0 flex-col gap-4 xl:sticky xl:top-8"
    >
      <div role="group" aria-label="Preview page" className="flex gap-2">
        <Button
          variant={shown === "page" ? "default" : "outline"}
          aria-pressed={shown === "page"}
          onClick={() => setShown("page")}
        >
          Booking page
        </Button>
        <Button
          variant={shown === "booked" ? "default" : "outline"}
          aria-pressed={shown === "booked"}
          onClick={() => setShown("booked")}
        >
          After booking
        </Button>
      </div>
      <div
        key={shown}
        tabIndex={0}
        role="region"
        aria-label="Preview of your page, scrollable"
        className="h-[min(48rem,80dvh)] overflow-y-auto rounded-3xl border shadow-lg outline-none focus-visible:ring-3 focus-visible:ring-ring"
      >
        <div inert className="flex min-h-full flex-col">
          {shown === "page" ? (
            <PortalView page={page} />
          ) : (
            <BookedPreview page={page} />
          )}
        </div>
      </div>
    </section>
  );
}

function BookedPreview({ page }: { page: Page }) {
  const now = useClock();
  const { business, services, staff } = page;
  const service = services.at(0);
  const startsAt = Math.ceil(now / HOUR_MS) * HOUR_MS + 3 * DAY_MS;
  return (
    <BookingDetails
      slug={business.slug}
      token="example"
      found={{
        business,
        booking: {
          serviceName: service?.name ?? "Example service",
          staffName: staff.at(0)?.name ?? business.terms.staff,
          priceMinor: service?.priceMinor ?? 0,
          currency: business.currency,
          startsAt,
          endsAt: startsAt + (service?.durationMin ?? 30) * MINUTE_MS,
          customer: {
            name: "Sam Example",
            email: "sam@example.com",
            phone: "",
            note: "",
          },
          status: "confirmed",
        },
      }}
    />
  );
}
