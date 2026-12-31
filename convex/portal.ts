import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { mutation, query } from "./_generated/server";
import { mergeRanges, parseDateString } from "./lib/availability";
import {
  assertConfirmed,
  bookingByToken,
  createBooking,
  findMoveSlots,
  findSlots,
  moveBooking,
  ownedService,
} from "./lib/bookings";
import { MINUTE_MS, SLOT_DAYS } from "./lib/constants";
import { appError } from "./lib/errors";
import schema from "./schema";

/*
 * Everything here is open to anonymous visitors. Return only the fields named
 * in these validators, never a whole document.
 */
const publicBusiness = schema.tables.businesses.validator.pick(
  "name",
  "slug",
  "timezone",
  "currency",
  "terms",
  "rules",
  "theme",
);

const publicService = schema.tables.services.validator
  .pick("name", "description", "durationMin", "priceMinor")
  .extend({ _id: v.id("services") });

const publicStaff = schema.tables.staff.validator
  .pick("name", "title", "bio")
  .extend({ _id: v.id("staff"), serviceIds: v.array(v.id("services")) });

const publicBooking = schema.tables.bookings.validator.pick(
  "serviceName",
  "staffName",
  "priceMinor",
  "currency",
  "startsAt",
  "endsAt",
  "customer",
  "status",
);

const publicDays = v.array(
  v.object({
    date: v.string(),
    slots: v.array(v.object({ startsAt: v.number(), endsAt: v.number() })),
  }),
);

const weekArgs = {
  from: v.string(),
  /** Only decides what is shown. Booking uses the server's own clock. */
  now: v.number(),
};

function publicSlots(days: Awaited<ReturnType<typeof findSlots>>) {
  return days.map(({ date, slots }) => ({
    date,
    slots: slots.map(({ startsAt, endsAt }) => ({ startsAt, endsAt })),
  }));
}

function assertWeek(args: { from: string; now: number }) {
  if (parseDateString(args.from) === null || !Number.isSafeInteger(args.now)) {
    throw appError("invalid_input", "Choose a valid date.");
  }
}

async function publishedBusiness(ctx: QueryCtx | MutationCtx, slug: string) {
  const business = await ctx.db
    .query("businesses")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique();
  return business?.published ? business : null;
}

function pickBusiness(business: Doc<"businesses">) {
  const { name, slug, timezone, currency, terms, rules, theme } = business;
  return { name, slug, timezone, currency, terms, rules, theme };
}

/** null for unknown and unpublished alike, so a draft page isn't revealed. */
export const page = query({
  args: { slug: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      business: publicBusiness,
      services: v.array(publicService),
      staff: v.array(publicStaff),
      hours: v.array(
        schema.tables.weeklyHours.validator.pick(
          "weekday",
          "startMin",
          "endMin",
        ),
      ),
    }),
  ),
  handler: async (ctx, args) => {
    const business = await publishedBusiness(ctx, args.slug);
    if (business === null) return null;
    const [services, staff, assignments, weeklyHours] = await Promise.all([
      ctx.db
        .query("services")
        .withIndex("by_business", (q) => q.eq("businessId", business._id))
        .collect(),
      ctx.db
        .query("staff")
        .withIndex("by_business", (q) => q.eq("businessId", business._id))
        .collect(),
      ctx.db
        .query("staffServices")
        .withIndex("by_business", (q) => q.eq("businessId", business._id))
        .collect(),
      ctx.db
        .query("weeklyHours")
        .withIndex("by_business", (q) => q.eq("businessId", business._id))
        .collect(),
    ]);
    const activeStaff = staff.filter((person) => person.active);
    const activeIds = new Set(activeStaff.map((person) => person._id));
    const offered = new Set(
      assignments
        .filter((row) => activeIds.has(row.staffId))
        .map((row) => row.serviceId),
    );
    return {
      business: pickBusiness(business),
      services: services
        .filter((service) => service.active && offered.has(service._id))
        .map(({ _id, name, description, durationMin, priceMinor }) => ({
          _id,
          name,
          description,
          durationMin,
          priceMinor,
        })),
      staff: activeStaff.map(({ _id, name, title, bio }) => ({
        _id,
        name,
        title,
        bio,
        serviceIds: assignments
          .filter((row) => row.staffId === _id)
          .map((row) => row.serviceId),
      })),
      hours: mergeRanges(
        weeklyHours.filter((range) => activeIds.has(range.staffId)),
      ),
    };
  },
});

/** A week of times, updating live as others book. */
export const slots = query({
  args: {
    slug: v.string(),
    serviceId: v.id("services"),
    staffId: v.union(v.id("staff"), v.null()),
    ...weekArgs,
  },
  returns: publicDays,
  handler: async (ctx, args) => {
    assertWeek(args);
    const business = await publishedBusiness(ctx, args.slug);
    if (business === null) {
      throw appError("not_found", "This page isn't taking bookings.");
    }
    const service = await ownedService(ctx, business, args.serviceId);
    return publicSlots(
      await findSlots(ctx, business, {
        service,
        staffId: args.staffId,
        from: args.from,
        days: SLOT_DAYS,
        now: args.now,
      }),
    );
  },
});

export const book = mutation({
  args: {
    slug: v.string(),
    serviceId: v.id("services"),
    staffId: v.union(v.id("staff"), v.null()),
    startsAt: v.number(),
    customer: schema.tables.bookings.validator.fields.customer,
    token: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, { slug, ...input }) => {
    const business = await publishedBusiness(ctx, slug);
    if (business === null) {
      throw appError("not_found", "This page isn't taking bookings.");
    }
    await createBooking(ctx, business, { ...input, source: "portal" });
    return null;
  },
});

/** The booking behind a private link. It works after a page is unpublished. */
async function linkedBooking(
  ctx: QueryCtx | MutationCtx,
  args: { slug: string; token: string },
) {
  const booking = await bookingByToken(ctx, args.token);
  if (booking === null) return null;
  const business = await ctx.db.get("businesses", booking.businessId);
  if (business === null || business.slug !== args.slug) return null;
  return { booking, business };
}

async function changeableBooking(
  ctx: MutationCtx,
  args: { slug: string; token: string },
) {
  const found = await linkedBooking(ctx, args);
  if (found === null) {
    throw appError("not_found", "We couldn't find that booking.");
  }
  assertConfirmed(found.booking);
  const cutoff =
    found.booking.startsAt - found.business.rules.changeCutoffMin * MINUTE_MS;
  if (Date.now() > cutoff) {
    throw appError(
      "invalid_input",
      `It's too late to change this online. Please contact ${found.business.name}.`,
    );
  }
  return found;
}

const linkArgs = { slug: v.string(), token: v.string() };

export const booking = query({
  args: linkArgs,
  returns: v.union(
    v.null(),
    v.object({ business: publicBusiness, booking: publicBooking }),
  ),
  handler: async (ctx, args) => {
    const found = await linkedBooking(ctx, args);
    if (found === null) return null;
    const {
      serviceName,
      staffName,
      priceMinor,
      currency,
      startsAt,
      endsAt,
      customer,
      status,
    } = found.booking;
    return {
      business: pickBusiness(found.business),
      booking: {
        serviceName,
        staffName,
        priceMinor,
        currency,
        startsAt,
        endsAt,
        customer,
        status,
      },
    };
  },
});

export const moveSlots = query({
  args: { ...linkArgs, ...weekArgs },
  returns: publicDays,
  handler: async (ctx, args) => {
    assertWeek(args);
    const found = await linkedBooking(ctx, args);
    if (found === null || found.booking.status !== "confirmed") return [];
    return publicSlots(
      await findMoveSlots(ctx, found.business, found.booking, {
        from: args.from,
        days: SLOT_DAYS,
        now: args.now,
      }),
    );
  },
});

export const reschedule = mutation({
  args: { ...linkArgs, startsAt: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { business, booking } = await changeableBooking(ctx, args);
    await moveBooking(ctx, business, booking, args.startsAt);
    return null;
  },
});

export const cancel = mutation({
  args: linkArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    const { booking } = await changeableBooking(ctx, args);
    await ctx.db.patch("bookings", booking._id, { status: "cancelled" });
    return null;
  },
});
