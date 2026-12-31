import type { Infer } from "convex/values";
import { v } from "convex/values";
import { MAX_ADVANCE_DAYS, MAX_NOTICE_MIN, SLOT_STEPS } from "./constants";

export const rulesValidator = v.object({
  slotStepMin: v.number(),
  minNoticeMin: v.number(),
  maxAdvanceDays: v.number(),
  changeCutoffMin: v.number(),
});

export type BookingRules = Infer<typeof rulesValidator>;

export function rulesProblem(rules: BookingRules): string | null {
  if (!SLOT_STEPS.includes(rules.slotStepMin)) {
    return "Choose one of the listed slot lengths.";
  }
  const inRange = (value: number, min: number, max: number) =>
    Number.isInteger(value) && value >= min && value <= max;
  if (!inRange(rules.minNoticeMin, 0, MAX_NOTICE_MIN)) {
    return "Minimum notice must be between 0 and 14 days.";
  }
  if (!inRange(rules.changeCutoffMin, 0, MAX_NOTICE_MIN)) {
    return "The change cutoff must be between 0 and 14 days.";
  }
  if (!inRange(rules.maxAdvanceDays, 1, MAX_ADVANCE_DAYS)) {
    return "Customers can book between 1 and 365 days ahead.";
  }
  if (rules.minNoticeMin >= rules.maxAdvanceDays * 24 * 60) {
    return "Minimum notice must be shorter than how far ahead customers can book.";
  }
  return null;
}
