import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { mutation, query } from "./_generated/server";
import { requireBusiness } from "./lib/auth";
import {
  parseDateString,
  slotsForDay,
  weeklyRangesProblem,
} from "./lib/availability";
import { MAX_TIME_OFF_MS, MAX_TIME_OFF_REASON_LENGTH } from "./lib/constants";
import { appError } from "./lib/errors";
import schema from "./schema";

function cleanReason(value: string): string {
  const text = value.trim().replace(/\s+/g, " ");
  if (text.length > MAX_TIME_OFF_REASON_LENGTH) {
    throw appError(
      "invalid_input",
      `Reason can be up to ${MAX_TIME_OFF_REASON_LENGTH} characters.`,
    );
  }
  return text;
}

async function ownedStaff(
  ctx: MutationCtx,
  staffId: Id<"staff">,
  businessId: Id<"businesses">,
) {
  const person = await ctx.db.get("staff", staffId);
  if (person === null || person.businessId !== businessId) {
    throw appError("not_found", "That team member no longer exists.");
  }
  return person;
}

export const list = query({
  args: {},
  returns: v.object({
    weeklyHours: v.array(schema.doc("weeklyHours")),
    timeOff: v.array(schema.doc("timeOff")),
  }),
  handler: async (ctx) => {
    const { business } = await requireBusiness(ctx);
    const weeklyHours = await ctx.db
      .query("weeklyHours")
      .withIndex("by_business", (q) => q.eq("businessId", business._id))
      .collect();
    const timeOff = await ctx.db
      .query("timeOff")
      .withIndex("by_business_start", (q) => q.eq("businessId", business._id))
      .collect();
    return { weeklyHours, timeOff };
  },
});

/** Replaces one person's whole week in one transaction. */
export const setWeeklyHours = mutation({
  args: {
    staffId: v.id("staff"),
    ranges: v.array(
      schema.tables.weeklyHours.validator.pick("weekday", "startMin", "endMin"),
    ),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { business } = await requireBusiness(ctx, { admin: true });
    await ownedStaff(ctx, args.staffId, business._id);
    const problem = weeklyRangesProblem(args.ranges);
    if (problem !== null) throw appError("invalid_input", problem);
    const existing = await ctx.db
      .query("weeklyHours")
      .withIndex("by_staff_weekday", (q) => q.eq("staffId", args.staffId))
      .collect();
    for (const row of existing) {
      await ctx.db.delete("weeklyHours", row._id);
    }
    const sorted = [...args.ranges].sort(
      (a, b) => a.weekday - b.weekday || a.startMin - b.startMin,
    );
    for (const range of sorted) {
      await ctx.db.insert("weeklyHours", {
        businessId: business._id,
        staffId: args.staffId,
        weekday: range.weekday,
        startMin: range.startMin,
        endMin: range.endMin,
      });
    }
    return null;
  },
});

export const addTimeOff = mutation({
  args: schema.tables.timeOff.validator.omit("businessId").fields,
  returns: v.null(),
  handler: async (ctx, args) => {
    const { business } = await requireBusiness(ctx, { admin: true });
    if (args.staffId !== null) {
      await ownedStaff(ctx, args.staffId, business._id);
    }
    if (!Number.isSafeInteger(args.startsAt) || !Number.isSafeInteger(args.endsAt)) {
      throw appError("invalid_input", "Choose a valid start and end time.");
    }
    if (args.endsAt <= args.startsAt) {
      throw appError("invalid_input", "The end time must be after the start time.");
    }
    if (args.endsAt - args.startsAt > MAX_TIME_OFF_MS) {
      throw appError("invalid_input", "Time off can be up to 1 year long.");
    }
    const reason = cleanReason(args.reason);
    await ctx.db.insert("timeOff", {
      businessId: business._id,
      staffId: args.staffId,
      startsAt: args.startsAt,
      endsAt: args.endsAt,
      reason,
    });
    return null;
  },
});

export const removeTimeOff = mutation({
  args: { timeOffId: v.id("timeOff") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { business } = await requireBusiness(ctx, { admin: true });
    const row = await ctx.db.get("timeOff", args.timeOffId);
    if (row === null || row.businessId !== business._id) {
      throw appError("not_found", "That time off no longer exists.");
    }
    await ctx.db.delete("timeOff", args.timeOffId);
    return null;
  },
});

/** Dashboard preview: the real slot engine for one day, with no bookings yet. */
export const preview = query({
  args: {
    date: v.string(),
    serviceId: v.id("services"),
    staffId: v.union(v.id("staff"), v.null()),
  },
  returns: v.array(
    v.object({
      startsAt: v.number(),
      endsAt: v.number(),
      staff: v.array(schema.doc("staff")),
    }),
  ),
  handler: async (ctx, args) => {
    const { business } = await requireBusiness(ctx);
    if (parseDateString(args.date) === null) {
      throw appError("invalid_input", "Choose a valid date.");
    }
    const service = await ctx.db.get("services", args.serviceId);
    if (service === null || service.businessId !== business._id) {
      throw appError("not_found", "That service no longer exists.");
    }
    const staff = await ctx.db
      .query("staff")
      .withIndex("by_business", (q) => q.eq("businessId", business._id))
      .collect();
    const assignments = await ctx.db
      .query("staffServices")
      .withIndex("by_service", (q) => q.eq("serviceId", service._id))
      .collect();
    const assigned = new Set(assignments.map((row) => row.staffId));
    if (
      args.staffId !== null &&
      !staff.some((person) => person._id === args.staffId)
    ) {
      throw appError("not_found", "That team member no longer exists.");
    }
    const eligible = staff.filter(
      (person) =>
        person.active &&
        assigned.has(person._id) &&
        (args.staffId === null || person._id === args.staffId),
    );
    if (eligible.length === 0) return [];

    const [weeklyHours, timeOff] = await Promise.all([
      ctx.db
        .query("weeklyHours")
        .withIndex("by_business", (q) => q.eq("businessId", business._id))
        .collect(),
      ctx.db
        .query("timeOff")
        .withIndex("by_business_start", (q) => q.eq("businessId", business._id))
        .collect(),
    ]);
    return slotsForDay(
      {
        timeZone: business.timezone,
        rules: business.rules,
        service,
        staff: eligible,
        weeklyHours,
        timeOff,
        // Phase 3 adds confirmed bookings here as blocked intervals.
        busy: [],
      },
      args.date,
      Date.now(),
    );
  },
});
