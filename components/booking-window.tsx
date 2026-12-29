import type { BookingRules } from "@/convex/lib/rules";
import { formatMinutes } from "@/lib/format";

/** When customers can book, from now into the future. Not drawn to scale. */
export function BookingWindow({ rules }: { rules: BookingRules }) {
  const { minNoticeMin, maxAdvanceDays, slotStepMin, changeCutoffMin } = rules;
  return (
    <div className="flex flex-col gap-7">
      <ol className="flex gap-1.5 text-sm">
        {minNoticeMin > 0 && (
          <li className="flex w-[26%] min-w-0 flex-col gap-1.5">
            <span aria-hidden className="mb-2.5 h-14 rounded-l-xl bg-muted" />
            <span className="font-medium">Too soon</span>
            <span className="text-muted-foreground">
              Next {formatMinutes(minNoticeMin)}
            </span>
          </li>
        )}
        <li className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span
            aria-hidden
            className="mb-2.5 h-14 bg-primary"
            style={{
              borderRadius: minNoticeMin > 0 ? undefined : "0.75rem 0 0 0.75rem",
              backgroundImage:
                "linear-gradient(to right, rgb(255 255 255 / 0.28) 1px, transparent 1px)",
              backgroundSize: `${Math.max(6, slotStepMin * 0.8)}px 100%`,
            }}
          />
          <span className="font-medium">Open for booking</span>
          <span className="text-muted-foreground">
            Up to {maxAdvanceDays} days ahead
          </span>
        </li>
        <li className="flex w-[22%] min-w-0 flex-col gap-1.5">
          <span aria-hidden className="mb-2.5 h-14 rounded-r-xl bg-muted" />
          <span className="font-medium">Not yet</span>
          <span className="text-muted-foreground">Opens daily</span>
        </li>
      </ol>
      <p className="text-sm leading-relaxed text-pretty text-muted-foreground">
        A start time every {formatMinutes(slotStepMin)}. Customers can cancel or
        reschedule until{" "}
        {changeCutoffMin === 0
          ? "the start time"
          : `${formatMinutes(changeCutoffMin)} before`}
        .
      </p>
    </div>
  );
}
