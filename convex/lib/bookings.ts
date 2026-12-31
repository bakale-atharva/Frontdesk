import { v, type Infer } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import {
  addDaysToDateString,
  dateStringInZone,
  slotsForDay,
  wallTimeToUtc,
} from "./availability";
import {
  BOOKING_TOKEN_PATTERN,
  EMAIL_PATTERN,
  MAX_BLOCK_MS,
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_PHONE_LENGTH,
  MAX_TIME_OFF_MS,
  MINUTE_MS,
} from "./constants";
import { appError } from "./errors";
import { limits } from "./limits";

type Customer = Doc<"bookings">["customer"];
type BookableService = Pick<
  Doc<"services">,
  "_id" | "durationMin" | "bufferMin"
>;

const slotTaken = () =>
  appError("slot_taken", "That time was just taken. Please pick another one.");

/** Only this hash is stored, so a database leak doesn't open any booking. */
export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function bookingByToken(
  ctx: QueryCtx | MutationCtx,
  token: string,
): Promise<Doc<"bookings"> | null> {
  if (!BOOKING_TOKEN_PATTERN.test(token)) return null;
  const tokenHash = await hashToken(token);
  return await ctx.db
    .query("bookings")
    .withIndex("by_tokenHash", (q) => q.eq("tokenHash", tokenHash))
    .unique();
}

/** Midnight to midnight in the business's timezone, as UTC [start, end). */
export function dayBounds(timeZone: string, date: string) {
  return {
    startsAt: wallTimeToUtc(timeZone, date, 0, "start"),
    endsAt: wallTimeToUtc(timeZone, addDaysToDateString(date, 1), 0, "start"),
  };
}

/** A business's bookings that start in [startsAt, endsAt), in time order. */
export async function bookingsBetween(
  ctx: QueryCtx | MutationCtx,
  businessId: Id<"businesses">,
  startsAt: number,
  endsAt: number,
) {
  return await ctx.db
    .query("bookings")
    .withIndex("by_business_start", (q) =>
      q
        .eq("businessId", businessId)
        .gte("startsAt", startsAt)
        .lt("startsAt", endsAt),
    )
    .collect();
}

/** Time off that touches [startsAt, endsAt). */
export async function timeOffBetween(
  ctx: QueryCtx | MutationCtx,
  businessId: Id<"businesses">,
  window: { startsAt: number; endsAt: number },
) {
  const rows = await ctx.db
    .query("timeOff")
    .withIndex("by_business_start", (q) =>
      q
        .eq("businessId", businessId)
        .gte("startsAt", window.startsAt - MAX_TIME_OFF_MS)
        .lt("startsAt", window.endsAt),
    )
    .collect();
  return rows.filter((row) => row.endsAt > window.startsAt);
}

/** Every booking that isn't cancelled and may block time in the window. */
async function blockingBookings(
  ctx: QueryCtx | MutationCtx,
  staffId: Id<"staff">,
  window: { startsAt: number; endsAt: number },
) {
  const rows = await ctx.db
    .query("bookings")
    .withIndex("by_staff_start", (q) =>
      q
        .eq("staffId", staffId)
        .gte("startsAt", window.startsAt - MAX_BLOCK_MS)
        .lt("startsAt", window.endsAt + MAX_BLOCK_MS),
    )
    .collect();
  return rows.filter((row) => row.status !== "cancelled");
}

/**
 * Bookable times for consecutive days. The portal, the dashboard, the agent
 * and every booking check use this, so they can never disagree.
 */
export async function findSlots(
  ctx: QueryCtx | MutationCtx,
  business: Doc<"businesses">,
  options: {
    service: BookableService;
    /** null means anyone who offers the service. */
    staffId: Id<"staff"> | null;
    from: string;
    days: number;
    now: number;
    /** The booking being moved, which must not block itself. */
    moving?: Id<"bookings">;
  },
) {
  const { service, staffId, now } = options;
  const dates = Array.from({ length: options.days }, (_, index) =>
    addDaysToDateString(options.from, index),
  );
  const window = {
    startsAt: dayBounds(business.timezone, dates[0]).startsAt,
    endsAt: dayBounds(business.timezone, dates[dates.length - 1]).endsAt,
  };
  const [staff, assignments, weeklyHours, timeOff] = await Promise.all([
    ctx.db
      .query("staff")
      .withIndex("by_business", (q) => q.eq("businessId", business._id))
      .collect(),
    ctx.db
      .query("staffServices")
      .withIndex("by_service", (q) => q.eq("serviceId", service._id))
      .collect(),
    ctx.db
      .query("weeklyHours")
      .withIndex("by_business", (q) => q.eq("businessId", business._id))
      .collect(),
    timeOffBetween(ctx, business._id, {
      startsAt: window.startsAt,
      endsAt: window.endsAt + MAX_BLOCK_MS,
    }),
  ]);
  const assigned = new Set(assignments.map((row) => row.staffId));
  const eligible = staff.filter(
    (person) =>
      person.active &&
      assigned.has(person._id) &&
      (staffId === null || person._id === staffId),
  );
  const booked = (
    await Promise.all(
      eligible.map((person) => blockingBookings(ctx, person._id, window)),
    )
  ).flat();
  const busy = booked.filter((row) => row._id !== options.moving);
  return dates.map((date) => ({
    date,
    slots: slotsForDay(
      {
        timeZone: business.timezone,
        rules: business.rules,
        service,
        staff: eligible,
        weeklyHours,
        timeOff,
        busy,
      },
      date,
      now,
    ),
  }));
}

/** Only the times, without who is free. */
export const slotDaysValidator = v.array(
  v.object({
    date: v.string(),
    slots: v.array(v.object({ startsAt: v.number(), endsAt: v.number() })),
  }),
);

export function slotTimes(
  days: Awaited<ReturnType<typeof findSlots>>,
): Infer<typeof slotDaysValidator> {
  return days.map(({ date, slots }) => ({
    date,
    slots: slots.map(({ startsAt, endsAt }) => ({ startsAt, endsAt })),
  }));
}

export async function ownedService(
  ctx: QueryCtx | MutationCtx,
  business: Doc<"businesses">,
  serviceId: Id<"services">,
) {
  const service = await ctx.db.get("services", serviceId);
  if (
    service === null ||
    service.businessId !== business._id ||
    !service.active
  ) {
    throw appError("not_found", "That service can't be booked right now.");
  }
  return service;
}

function cleanCustomer(input: Customer): Customer {
  const line = (value: string) => value.trim().replace(/\s+/g, " ");
  const customer = {
    name: line(input.name),
    email: input.email.trim(),
    phone: line(input.phone),
    note: input.note.trim(),
  };
  if (customer.name === "") {
    throw appError("invalid_input", "Enter your name.");
  }
  if (
    customer.email.length > MAX_EMAIL_LENGTH ||
    !EMAIL_PATTERN.test(customer.email)
  ) {
    throw appError("invalid_input", "Enter a valid email address.");
  }
  if (
    customer.name.length > MAX_NAME_LENGTH ||
    customer.phone.length > MAX_PHONE_LENGTH ||
    customer.note.length > MAX_NOTE_LENGTH
  ) {
    throw appError("invalid_input", "One of the details is too long.");
  }
  return customer;
}

/** The free person with the fewest bookings that day, then dashboard order. */
async function leastBusy(
  ctx: MutationCtx,
  staff: Doc<"staff">[],
  day: { startsAt: number; endsAt: number },
) {
  const counted = await Promise.all(
    staff.map(async (person) => {
      const rows = await blockingBookings(ctx, person._id, day);
      const count = rows.filter(
        (row) => row.startsAt >= day.startsAt && row.startsAt < day.endsAt,
      ).length;
      return { person, count };
    }),
  );
  counted.sort(
    (a, b) => a.count - b.count || a.person.order - b.person.order,
  );
  return counted[0].person;
}

/**
 * The only way a booking is made. It checks everything again inside one
 * transaction: Convex reruns it if a conflicting booking lands first, so two
 * people can never take the same time.
 */
export async function createBooking(
  ctx: MutationCtx,
  business: Doc<"businesses">,
  input: {
    serviceId: Id<"services">;
    staffId: Id<"staff"> | null;
    startsAt: number;
    customer: Customer;
    /** Made in the customer's browser, and sent again with a retry. */
    token: string;
    source: Doc<"bookings">["source"];
  },
): Promise<Doc<"bookings">> {
  if (!BOOKING_TOKEN_PATTERN.test(input.token)) {
    throw appError("invalid_input", "Reload the page and try again.");
  }
  const existing = await bookingByToken(ctx, input.token);
  if (existing !== null) {
    if (existing.businessId !== business._id) {
      throw appError("invalid_input", "Reload the page and try again.");
    }
    return existing;
  }

  const customer = cleanCustomer(input.customer);
  const byEmail = await limits.limit(ctx, "bookPerEmail", {
    key: `${business._id}:${customer.email.toLowerCase()}`,
  });
  const byBusiness = await limits.limit(ctx, "bookPerBusiness", {
    key: business._id,
  });
  if (!byEmail.ok || !byBusiness.ok) {
    throw appError(
      "rate_limited",
      "Too many bookings in a short time. Please try again later.",
    );
  }

  if (!Number.isSafeInteger(input.startsAt)) throw slotTaken();
  const service = await ownedService(ctx, business, input.serviceId);
  const date = dateStringInZone(input.startsAt, business.timezone);
  const [day] = await findSlots(ctx, business, {
    service,
    staffId: input.staffId,
    from: date,
    days: 1,
    now: Date.now(),
  });
  const slot = day.slots.find((option) => option.startsAt === input.startsAt);
  if (slot === undefined) throw slotTaken();
  const person = await leastBusy(
    ctx,
    slot.staff,
    dayBounds(business.timezone, date),
  );

  const bookingId = await ctx.db.insert("bookings", {
    businessId: business._id,
    serviceId: service._id,
    staffId: person._id,
    serviceName: service.name,
    staffName: person.name,
    priceMinor: service.priceMinor,
    currency: business.currency,
    startsAt: slot.startsAt,
    endsAt: slot.endsAt,
    blockedUntil: slot.endsAt + service.bufferMin * MINUTE_MS,
    customer,
    status: "confirmed",
    source: input.source,
    tokenHash: await hashToken(input.token),
  });
  const booking = await ctx.db.get("bookings", bookingId);
  if (booking === null) throw new Error("The booking was not saved.");
  return booking;
}

/** Times a booking can move to: same person, same length, same checks. */
export async function findMoveSlots(
  ctx: QueryCtx | MutationCtx,
  business: Doc<"businesses">,
  booking: Doc<"bookings">,
  options: { from: string; days: number; now: number },
) {
  return await findSlots(ctx, business, {
    ...options,
    // Keep what was booked, even if the service was edited or hidden since.
    service: {
      _id: booking.serviceId,
      durationMin: (booking.endsAt - booking.startsAt) / MINUTE_MS,
      bufferMin: (booking.blockedUntil - booking.endsAt) / MINUTE_MS,
    },
    staffId: booking.staffId,
    moving: booking._id,
  });
}

export async function moveBooking(
  ctx: MutationCtx,
  business: Doc<"businesses">,
  booking: Doc<"bookings">,
  startsAt: number,
) {
  assertConfirmed(booking);
  if (!Number.isSafeInteger(startsAt)) throw slotTaken();
  if (startsAt === booking.startsAt) return;
  const [day] = await findMoveSlots(ctx, business, booking, {
    from: dateStringInZone(startsAt, business.timezone),
    days: 1,
    now: Date.now(),
  });
  const slot = day.slots.find((option) => option.startsAt === startsAt);
  if (slot === undefined) throw slotTaken();
  await ctx.db.patch("bookings", booking._id, {
    startsAt: slot.startsAt,
    endsAt: slot.endsAt,
    blockedUntil: slot.endsAt + (booking.blockedUntil - booking.endsAt),
  });
}

export function assertConfirmed(booking: Doc<"bookings">) {
  if (booking.status !== "confirmed") {
    throw appError("invalid_input", "This booking can no longer be changed.");
  }
}
