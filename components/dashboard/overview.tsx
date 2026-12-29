"use client";

import Link from "next/link";
import { BookingPagePreview } from "@/components/booking-page-preview";
import { BookingWindow } from "@/components/booking-window";
import { buttonVariants } from "@/components/ui/button";
import { useWorkspace } from "@/components/workspace/workspace-gate";
import { CATEGORY_PRESETS } from "@/convex/lib/categories";
import { cn } from "@/lib/utils";

export function Overview() {
  const { business, isAdmin } = useWorkspace();
  const { name, slug, published, terms, theme, rules } = business;
  const preset = CATEGORY_PRESETS[business.category];
  const details = [
    ["Type", preset.label],
    ["Timezone", business.timezone.replaceAll("_", " ")],
    ["Currency", business.currency],
    ["People", terms.staffPlural],
    ["Visits", terms.bookingPlural],
  ];
  return (
    <>
      <header className="stage relative isolate grid overflow-hidden rounded-3xl lg:grid-cols-[1fr_minmax(0,22rem)] lg:gap-10">
        <div
          aria-hidden
          className="stage-rulings absolute inset-y-0 right-0 -z-10 hidden w-[27rem] lg:block"
        />
        <div className="flex min-w-0 flex-col items-start justify-between gap-12 p-6 sm:p-10">
          <p className="flex items-center gap-2.5 rounded-full bg-white/15 px-3.5 py-1.5 text-sm font-medium">
            <span
              aria-hidden
              className={cn(
                "size-2 rounded-full",
                published ? "bg-white" : "border border-white",
              )}
            />
            {published ? "Published" : "Not published"}
          </p>
          <div className="flex w-full min-w-0 flex-col items-start gap-5">
            <div className="w-full min-w-0">
              <h1 className="text-4xl leading-tight font-semibold tracking-tight break-words sm:text-6xl">
                {name}
              </h1>
              <p className="mt-2 font-mono text-sm break-all">/b/{slug}</p>
            </div>
            <Link
              href="/dashboard/settings"
              className={cn(
                buttonVariants({ size: "lg" }),
                "bg-white text-stage hover:bg-white/90 focus-visible:ring-white/60",
              )}
            >
              {isAdmin ? "Edit settings" : "View settings"}
            </Link>
          </div>
        </div>
        <div className="hidden max-h-96 flex-col gap-3 pt-8 pr-10 lg:flex">
          <p className="text-sm font-medium">Example with sample services</p>
          <BookingPagePreview
            name={name}
            terms={terms}
            theme={theme}
            services={preset.sampleServices}
          />
        </div>
      </header>
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section className="flex flex-col gap-6 rounded-3xl border bg-card p-6 sm:p-8">
          <h2 className="text-lg font-semibold tracking-tight">
            When customers can book
          </h2>
          <BookingWindow rules={rules} />
        </section>
        <section className="flex flex-col gap-4 rounded-3xl border bg-card p-6 sm:p-8">
          <h2 className="text-lg font-semibold tracking-tight">Details</h2>
          <dl>
            {details.map(([label, value]) => (
              <div
                key={label}
                className="flex items-baseline justify-between gap-6 border-b py-2.5 last:border-b-0 last:pb-0"
              >
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="min-w-0 text-right font-medium break-words">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
