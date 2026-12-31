import { Show } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";
import { SetUpLink } from "@/components/marketing/set-up-link";
import { PlansTable } from "@/components/plans-table";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Take bookings for free. Add the booking agent with Pro.",
};

export default function PricingPage() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-16 sm:px-8 lg:py-28">
      <div className="mb-14 grid gap-8 lg:mb-20 lg:grid-cols-[1.5fr_1fr] lg:items-end lg:gap-20">
        <h1 className="text-5xl leading-[1.02] font-semibold tracking-tighter text-balance sm:text-7xl">
          Free to take bookings
        </h1>
        <div className="flex flex-col gap-8">
          <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
            Your booking page, schedule and team cost nothing. Pro adds an agent
            that books customers by chat.
          </p>
          <Suspense>
            <Show when="signed-out">
              <SetUpLink />
            </Show>
          </Suspense>
        </div>
      </div>
      <PlansTable />
      <p className="mt-10 text-sm text-muted-foreground">
        Payments here are in test mode. No real card is charged.
      </p>
    </main>
  );
}
