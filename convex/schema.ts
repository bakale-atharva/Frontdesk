import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { entitlementValidator } from "./lib/billing";
import { contentValidator } from "./lib/brand";
import {
  categoryValidator,
  termsValidator,
  themeValidator,
} from "./lib/categories";
import { rulesValidator } from "./lib/rules";

export default defineSchema({
  // One per Clerk organization.
  businesses: defineTable({
    orgId: v.string(),
    slug: v.string(),
    name: v.string(),
    category: categoryValidator,
    timezone: v.string(),
    currency: v.string(),
    terms: termsValidator,
    rules: rulesValidator,
    theme: themeValidator,
    // Unset until the business first saves its page.
    content: v.optional(contentValidator),
    logoId: v.optional(v.id("_storage")),
    coverId: v.optional(v.id("_storage")),
    published: v.boolean(),
  })
    .index("by_orgId", ["orgId"])
    .index("by_slug", ["slug"]),

  services: defineTable({
    businessId: v.id("businesses"),
    name: v.string(),
    description: v.string(),
    durationMin: v.number(),
    bufferMin: v.number(),
    // Whole minor units (cents, paise).
    priceMinor: v.number(),
    active: v.boolean(),
    order: v.number(),
  }).index("by_business", ["businessId", "order"]),

  staff: defineTable({
    businessId: v.id("businesses"),
    name: v.string(),
    title: v.string(),
    bio: v.string(),
    photoId: v.union(v.id("_storage"), v.null()),
    active: v.boolean(),
    order: v.number(),
  }).index("by_business", ["businessId", "order"]),

  staffServices: defineTable({
    businessId: v.id("businesses"),
    staffId: v.id("staff"),
    serviceId: v.id("services"),
  })
    .index("by_business", ["businessId"])
    .index("by_staff", ["staffId"])
    .index("by_service", ["serviceId"]),

  weeklyHours: defineTable({
    businessId: v.id("businesses"),
    staffId: v.id("staff"),
    // 0 = Sunday … 6 = Saturday, in the business's timezone.
    weekday: v.number(),
    // Minutes after local midnight: [startMin, endMin).
    startMin: v.number(),
    endMin: v.number(),
  })
    .index("by_business", ["businessId"])
    .index("by_staff_weekday", ["staffId", "weekday"]),

  timeOff: defineTable({
    businessId: v.id("businesses"),
    // null means the whole business is closed.
    staffId: v.union(v.id("staff"), v.null()),
    // UTC milliseconds, half-open [startsAt, endsAt).
    startsAt: v.number(),
    endsAt: v.number(),
    reason: v.string(),
  }).index("by_business_start", ["businessId", "startsAt"]),

  bookings: defineTable({
    businessId: v.id("businesses"),
    serviceId: v.id("services"),
    staffId: v.id("staff"),
    // What was agreed, kept when the service or person is edited later.
    serviceName: v.string(),
    staffName: v.string(),
    priceMinor: v.number(),
    currency: v.string(),
    startsAt: v.number(),
    endsAt: v.number(),
    // endsAt plus the buffer: nothing else starts for this person before it.
    blockedUntil: v.number(),
    customer: v.object({
      name: v.string(),
      email: v.string(),
      phone: v.string(),
      note: v.string(),
    }),
    status: v.union(
      v.literal("confirmed"),
      v.literal("cancelled"),
      v.literal("completed"),
      v.literal("no_show"),
    ),
    source: v.union(v.literal("portal"), v.literal("agent")),
    // SHA-256 of the customer's private link token.
    tokenHash: v.string(),
  })
    .index("by_staff_start", ["staffId", "startsAt"])
    .index("by_business", ["businessId"])
    .index("by_business_start", ["businessId", "startsAt"])
    .index("by_tokenHash", ["tokenHash"]),

  // A customer's conversation with the booking agent. The messages themselves
  // are in the agent component, under threadId.
  chats: defineTable({
    businessId: v.id("businesses"),
    // SHA-256 of a secret that stays in the customer's browser tab.
    tokenHash: v.string(),
    threadId: v.string(),
    messageCount: v.number(),
    // When the reply being written was asked for.
    replyingSince: v.union(v.number(), v.null()),
    // Why the last message got no reply.
    problem: v.union(v.literal("limit"), v.literal("failed"), v.null()),
    // What the agent offered. Only the customer can turn it into a booking.
    proposal: v.union(
      v.null(),
      v.object({
        serviceId: v.id("services"),
        // null means anyone who is free.
        staffId: v.union(v.id("staff"), v.null()),
        startsAt: v.number(),
      }),
    ),
  }).index("by_tokenHash", ["tokenHash"]),

  // What each organization has paid for. Only the Clerk webhook writes here.
  entitlements: defineTable(entitlementValidator)
    .index("by_org_plan", ["orgId", "plan"])
    .index("by_item", ["itemId"]),
});
