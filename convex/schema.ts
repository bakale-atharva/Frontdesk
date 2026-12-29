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
});
