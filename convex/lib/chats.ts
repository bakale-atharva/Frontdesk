import { v, type Infer } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import {
  dateStringInZone,
  parseDateString,
  timeStringInZone,
} from "./availability";
import { hasAgentBooking } from "./billing";
import { findSlots, hashToken } from "./bookings";
import {
  ANYONE_WORDS,
  BOOKING_TOKEN_PATTERN,
  MINUTE_MS,
  WEEKDAY_NAMES,
} from "./constants";
import { publicPage, publishedBusiness } from "./page";

type Ctx = QueryCtx | MutationCtx;

/** What the customer sees on the confirm card. */
export const offerValidator = v.object({
  serviceId: v.id("services"),
  staffId: v.union(v.id("staff"), v.null()),
  startsAt: v.number(),
  endsAt: v.number(),
  serviceName: v.string(),
  priceMinor: v.number(),
  /** null means anyone who is free. */
  staffName: v.union(v.string(), v.null()),
  /** False once someone else has taken the time. */
  free: v.boolean(),
});

/** The published business behind a page, if its plan includes the agent. */
export async function chatBusiness(
  ctx: Ctx,
  slug: string,
  now: number,
): Promise<Doc<"businesses"> | null> {
  const business = await publishedBusiness(ctx, slug);
  if (business === null) return null;
  return (await hasAgentBooking(ctx, business.orgId, now)) ? business : null;
}

export async function chatByToken(
  ctx: Ctx,
  token: string,
): Promise<Doc<"chats"> | null> {
  if (!BOOKING_TOKEN_PATTERN.test(token)) return null;
  const tokenHash = await hashToken(token);
  return await ctx.db
    .query("chats")
    .withIndex("by_tokenHash", (q) => q.eq("tokenHash", tokenHash))
    .unique();
}

/**
 * The chat and its business, for the agent's own functions. Checked on every
 * call: a page can be unpublished, or a plan can end, halfway through a reply.
 */
export async function openChat(ctx: Ctx, chatId: Id<"chats">) {
  const chat = await ctx.db.get("chats", chatId);
  if (chat === null) return null;
  const owner = await ctx.db.get("businesses", chat.businessId);
  if (owner === null) return null;
  const business = await chatBusiness(ctx, owner.slug, Date.now());
  return business && { chat, business };
}

/** The proposal as the customer should see it now, or null if it's gone. */
export async function currentOffer(
  ctx: Ctx,
  business: Doc<"businesses">,
  { serviceId, staffId, startsAt }: NonNullable<Doc<"chats">["proposal"]>,
  now: number,
): Promise<Infer<typeof offerValidator> | null> {
  const service = await ctx.db.get("services", serviceId);
  const person = staffId && (await ctx.db.get("staff", staffId));
  if (!service?.active || (staffId !== null && !person)) return null;
  const [day] = await findSlots(ctx, business, {
    service,
    staffId,
    from: dateStringInZone(startsAt, business.timezone),
    days: 1,
    now,
  });
  return {
    serviceId,
    staffId,
    startsAt,
    endsAt: startsAt + service.durationMin * MINUTE_MS,
    serviceName: service.name,
    priceMinor: service.priceMinor,
    staffName: person?.name ?? null,
    free: day.slots.some((slot) => slot.startsAt === startsAt),
  };
}

/** How the agent names things. Names, not IDs: small models garble long IDs. */
export const requestValidator = v.object({
  service: v.string(),
  staff: v.union(v.string(), v.null()),
  date: v.string(),
});

const sameName = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Turns the model's words into records of this one business. A problem is
 * written for the model, so it can correct itself.
 */
export async function resolveRequest(
  ctx: Ctx,
  business: Doc<"businesses">,
  request: Infer<typeof requestValidator>,
) {
  const page = await publicPage(ctx, business);
  if (parseDateString(request.date) === null) {
    return { problem: "Write the date as YYYY-MM-DD." };
  }
  const offered = page.services.find((option) =>
    sameName(option.name, request.service),
  );
  const service = offered && (await ctx.db.get("services", offered._id));
  if (!service) {
    return {
      problem: `No service has that name. Use one of: ${page.services.map((option) => option.name).join("; ")}.`,
    };
  }
  const staff = request.staff ?? "";
  if (ANYONE_WORDS.some((word) => sameName(word, staff))) {
    return { service, staffId: null };
  }
  const people = page.staff.filter((person) =>
    person.serviceIds.includes(service._id),
  );
  const person = people.find((option) => sameName(option.name, staff));
  if (!person) {
    return {
      problem: `They don't offer ${service.name}. Use one of: ${people.map((option) => option.name).join("; ")}. Or leave staff out for anyone.`,
    };
  }
  return { service, staffId: person._id };
}

/** "Monday 2027-01-04", as models get weekdays wrong when left to work them out. */
export function namedDay(date: string): string {
  return `${WEEKDAY_NAMES[new Date(`${date}T00:00:00Z`).getUTCDay()]} ${date}`;
}

/** Days with something free, as local dates and 24-hour times. */
export function freeTimes(
  days: Awaited<ReturnType<typeof findSlots>>,
  timeZone: string,
) {
  return days
    .filter((day) => day.slots.length > 0)
    .map((day) => ({
      day: namedDay(day.date),
      times: day.slots.map((slot) => timeStringInZone(slot.startsAt, timeZone)),
    }));
}
