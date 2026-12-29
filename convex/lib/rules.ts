import type { Infer } from "convex/values";
import { v } from "convex/values";

export const rulesValidator = v.object({
  slotStepMin: v.number(),
  minNoticeMin: v.number(),
  maxAdvanceDays: v.number(),
  changeCutoffMin: v.number(),
});

export type BookingRules = Infer<typeof rulesValidator>;

export const DEFAULT_RULES: BookingRules = {
  slotStepMin: 15,
  minNoticeMin: 120,
  maxAdvanceDays: 60,
  changeCutoffMin: 120,
};

export const SLOT_STEPS = [5, 10, 15, 20, 30, 60] as const;
export const MAX_NOTICE_MIN = 14 * 24 * 60;
export const MAX_ADVANCE_DAYS = 365;

export function rulesProblem(rules: BookingRules): string | null {
  if (!(SLOT_STEPS as readonly number[]).includes(rules.slotStepMin)) {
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
