import { v, type Infer } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { mutation, query } from "./_generated/server";
import { requireBusiness } from "./lib/auth";
import {
  addDaysToDateString,
  dateStringInZone,
  parseDateString,
} from "./lib/availability";
import {
  assertConfirmed,
  bookingsBetween,
  dayBounds,
  findMoveSlots,
  moveBooking,
  slotDaysValidator,
  slotTimes,
  timeOffBetween,
} from "./lib/bookings";
import {
  DAY_MS,
  MAX_SCHEDULE_DAYS,
  SLOT_DAYS,
  SOURCE_SPLIT_DAYS,
  SOURCE_SPLIT_LIMIT,
} from "./lib/constants";
import { appError } from "./lib/errors";
import schema from "./schema";

/*
 * Any member of the business can see and manage its bookings. The hash of the
 * customer's private link never leaves the server.
 */
const dashboardBooking = schema.doc("bookings").omit("tokenHash");

function withoutHash(
  booking: Doc<"bookings">,
): Infer<typeof dashboardBooking> {
  const { tokenHash, ...rest } = booking;
  void tokenHash;
  return rest;
}

async function ownedBooking(
  ctx: QueryCtx | MutationCtx,
  bookingId: Id<"bookings">,
) {
  const { business } = await requireBusiness(ctx);
  const booking = await ctx.db.get("bookings", bookingId);
  if (booking === null || booking.businessId !== business._id) {
    throw appError("not_found", "That booking no longer exists.");
  }
  return { business, booking };
}

/** Bookings that start on these days, plus time off that touches them. */
export const schedule = query({
  args: { from: v.string(), days: v.number() },
  returns: v.object({
    bookings: v.array(dashboardBooking),
    timeOff: v.array(schema.doc("timeOff")),
  }),
  handler: async (ctx, args) => {
    const { business } = await requireBusiness(ctx);
    if (
      parseDateString(args.from) === null ||
      !Number.isInteger(args.days) ||
      args.days < 1 ||
      args.days > MAX_SCHEDULE_DAYS
    ) {
      throw appError("invalid_input", "Choose a valid date.");
    }
    const { startsAt } = dayBounds(business.timezone, args.from);
    const { endsAt } = dayBounds(
      business.timezone,
      addDaysToDateString(args.from, args.days - 1),
    );
    const [bookings, timeOff] = await Promise.all([
      bookingsBetween(ctx, business._id, startsAt, endsAt),
      timeOffBetween(ctx, business._id, { startsAt, endsAt }),
    ]);
    return { bookings: bookings.map(withoutHash), timeOff };
  },
});

export const get = query({
  args: { bookingId: v.id("bookings") },
  returns: dashboardBooking,
  handler: async (ctx, args) => {
    const { booking } = await ownedBooking(ctx, args.bookingId);
    return withoutHash(booking);
  },
});

/** Today, the week after it, and where recent bookings came from. */
export const overview = query({
  args: {
    /** Only decides what is shown. */
    now: v.number(),
  },
  returns: v.object({
    today: v.array(dashboardBooking),
    upcoming: v.array(dashboardBooking),
    sources: v.object({
      portal: v.number(),
      agent: v.number(),
      /** There were more bookings than were counted. */
      capped: v.boolean(),
    }),
  }),
  handler: async (ctx, args) => {
    const { business } = await requireBusiness(ctx);
    if (!Number.isSafeInteger(args.now)) {
      throw appError("invalid_input", "Reload the page and try again.");
    }
    const today = dateStringInZone(args.now, business.timezone);
    const { startsAt, endsAt } = dayBounds(business.timezone, today);
    const week = dayBounds(
      business.timezone,
      addDaysToDateString(today, SLOT_DAYS),
    );
    const [todays, next, recent] = await Promise.all([
      bookingsBetween(ctx, business._id, startsAt, endsAt),
      bookingsBetween(ctx, business._id, endsAt, week.endsAt),
      ctx.db
        .query("bookings")
        .withIndex("by_business", (q) =>
          q
            .eq("businessId", business._id)
            .gte("_creationTime", args.now - SOURCE_SPLIT_DAYS * DAY_MS),
        )
        .order("desc")
        .take(SOURCE_SPLIT_LIMIT),
    ]);
    const portal = recent.filter((row) => row.source === "portal").length;
    return {
      today: todays
        .filter((row) => row.status !== "cancelled")
        .map(withoutHash),
      upcoming: next
        .filter((row) => row.status === "confirmed")
        .map(withoutHash),
      sources: {
        portal,
        agent: recent.length - portal,
        capped: recent.length === SOURCE_SPLIT_LIMIT,
      },
    };
  },
});

/**
 * Records what happened. "Completed" and "no-show" can be taken back, because
 * the time stayed blocked. A cancelled booking can't: someone may have it now.
 */
export const setStatus = mutation({
  args: {
    bookingId: v.id("bookings"),
    status: schema.tables.bookings.validator.fields.status,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { booking } = await ownedBooking(ctx, args.bookingId);
    if (booking.status === args.status) return null;
    if (booking.status === "cancelled") {
      throw appError("invalid_input", "This booking was cancelled.");
    }
    if (args.status === "cancelled") assertConfirmed(booking);
    if (
      (args.status === "completed" || args.status === "no_show") &&
      booking.startsAt > Date.now()
    ) {
      throw appError("invalid_input", "This booking hasn't started yet.");
    }
    await ctx.db.patch("bookings", booking._id, { status: args.status });
    return null;
  },
});

export const moveSlots = query({
  args: {
    bookingId: v.id("bookings"),
    from: v.string(),
    now: v.number(),
  },
  returns: slotDaysValidator,
  handler: async (ctx, args) => {
    const { business, booking } = await ownedBooking(ctx, args.bookingId);
    if (
      parseDateString(args.from) === null ||
      !Number.isSafeInteger(args.now)
    ) {
      throw appError("invalid_input", "Choose a valid date.");
    }
    if (booking.status !== "confirmed") return [];
    return slotTimes(
      await findMoveSlots(ctx, business, booking, {
        from: args.from,
        days: SLOT_DAYS,
        now: args.now,
      }),
    );
  },
});

/** The same checks as booking: hours, time off, other bookings and notice. */
export const reschedule = mutation({
  args: { bookingId: v.id("bookings"), startsAt: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { business, booking } = await ownedBooking(ctx, args.bookingId);
    await moveBooking(ctx, business, booking, args.startsAt);
    return null;
  },
});
