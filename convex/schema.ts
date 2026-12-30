import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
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
});
