"use client";

import { SubscriptionDetailsButton } from "@clerk/nextjs/experimental";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { AdminNotice, Panel } from "@/components/dashboard/section";
import { PlansTable } from "@/components/plans-table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace } from "@/components/workspace/workspace-gate";
import { api } from "@/convex/_generated/api";
import { useClock } from "@/hooks/use-clock";

export function Billing() {
  const { business, isAdmin } = useWorkspace();
  const plan = useQuery(api.billing.current, { now: useClock() });

  return (
    <>
      {!isAdmin && <AdminNotice />}
      <Panel
        title="Your plan"
        description="The booking agent is a chat on your booking page. It finds a time with your customer and books it."
      >
        {plan === undefined ? (
          <Skeleton className="h-20 w-full rounded-2xl" />
        ) : (
          <div className="flex flex-col items-start gap-6">
            <div aria-live="polite">
              <p className="text-3xl font-semibold tracking-tight">
                {plan.agentBooking ? "Pro" : "Free"}
              </p>
              <p className="mt-2 leading-relaxed text-pretty text-muted-foreground">
                {planNote(plan, business.timezone)}
              </p>
            </div>
            {isAdmin && plan.pro !== null && (
              <SubscriptionDetailsButton for="organization">
                <Button variant="outline">Manage subscription</Button>
              </SubscriptionDetailsButton>
            )}
          </div>
        )}
      </Panel>
      {isAdmin && (
        <section className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold tracking-tight">
              Change plan
            </h2>
            <p className="text-sm text-muted-foreground">
              A change can take a minute to show above.
            </p>
          </div>
          <PlansTable />
        </section>
      )}
    </>
  );
}

function planNote(
  { agentBooking, pro }: FunctionReturnType<typeof api.billing.current>,
  timeZone: string,
): string {
  if (agentBooking && pro?.status === "canceled" && pro.periodEnd !== null) {
    const date = new Intl.DateTimeFormat("en", {
      dateStyle: "long",
      timeZone,
    }).format(pro.periodEnd);
    return `Cancelled. The booking agent stays on until ${date}.`;
  }
  if (agentBooking) return "The booking agent is included.";
  if (pro?.status === "past_due") {
    return "The last payment for Pro failed, so the booking agent is off. In the organization menu, open Manage, then Billing, to update the card.";
  }
  return "Customers can book on your page. The booking agent needs Pro.";
}
