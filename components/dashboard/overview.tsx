"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { useWorkspace } from "@/components/workspace/workspace-gate";
import { CATEGORY_PRESETS } from "@/convex/lib/categories";
import { formatMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";

export function Overview() {
  const { business, isAdmin } = useWorkspace();
  const facts = [
    ["Type", CATEGORY_PRESETS[business.category].label],
    ["Web address", `/b/${business.slug}`],
    ["Timezone", business.timezone.replaceAll("_", " ")],
    ["Currency", business.currency],
    ["People are called", business.terms.staffPlural],
    ["Visits are called", business.terms.bookingPlural],
    ["Minimum notice", formatMinutes(business.rules.minNoticeMin)],
    ["Book ahead", `Up to ${business.rules.maxAdvanceDays} days`],
  ];
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <h1 className="min-w-0 text-3xl font-semibold tracking-tight break-words">
            {business.name}
          </h1>
          <Badge variant={business.published ? "default" : "secondary"}>
            {business.published ? "Published" : "Not published"}
          </Badge>
        </div>
        <Link
          href="/dashboard/settings"
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          {isAdmin ? "Edit settings" : "View settings"}
        </Link>
      </header>
      <dl className="grid rounded-2xl border bg-card px-6 py-2 sm:grid-cols-2 sm:gap-x-10">
        {facts.map(([label, value]) => (
          <div
            key={label}
            className="flex items-baseline justify-between gap-6 border-b py-4 last:border-b-0 sm:nth-last-2:border-b-0"
          >
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="min-w-0 text-right font-medium break-words">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}
