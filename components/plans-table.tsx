"use client";

import { PricingTable } from "@clerk/nextjs";
import { Skeleton } from "@/components/ui/skeleton";

/** Clerk's plans and checkout. Clerk only lets an organization's admins pay. */
export function PlansTable() {
  return (
    <PricingTable
      for="organization"
      newSubscriptionRedirectUrl="/dashboard/billing"
      fallback={
        <div
          aria-busy="true"
          aria-label="Loading plans"
          className="grid gap-4 sm:grid-cols-2"
        >
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      }
    />
  );
}
