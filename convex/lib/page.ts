import { v, type Infer } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import schema from "../schema";
import { mergeRanges } from "./availability";
import { contentValidator } from "./brand";
import { EMPTY_CONTENT } from "./constants";

/*
 * What anonymous visitors may see of a business. The page and the dashboard's
 * preview of it are both built here, so the preview can't drift.
 */
export const publicBusiness = schema.tables.businesses.validator
  .pick("name", "slug", "timezone", "currency", "terms", "rules", "theme")
  .extend({ content: contentValidator });

const publicService = schema.tables.services.validator
  .pick("name", "description", "durationMin", "priceMinor")
  .extend({ _id: v.id("services") });

const publicStaff = schema.tables.staff.validator
  .pick("name", "title", "bio")
  .extend({ _id: v.id("staff"), serviceIds: v.array(v.id("services")) });

export const publicPageValidator = v.object({
  business: publicBusiness,
  logoUrl: v.union(v.string(), v.null()),
  coverUrl: v.union(v.string(), v.null()),
  services: v.array(publicService),
  staff: v.array(publicStaff),
  hours: v.array(
    schema.tables.weeklyHours.validator.pick("weekday", "startMin", "endMin"),
  ),
});

export function pickBusiness(
  business: Doc<"businesses">,
): Infer<typeof publicBusiness> {
  const { name, slug, timezone, currency, terms, rules, theme } = business;
  const content = business.content ?? EMPTY_CONTENT;
  return { name, slug, timezone, currency, terms, rules, theme, content };
}

export async function publicPage(
  ctx: QueryCtx | MutationCtx,
  business: Doc<"businesses">,
): Promise<Infer<typeof publicPageValidator>> {
  const [services, staff, assignments, weeklyHours, logoUrl, coverUrl] =
    await Promise.all([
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
      business.logoId ? ctx.storage.getUrl(business.logoId) : null,
      business.coverId ? ctx.storage.getUrl(business.coverId) : null,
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
    logoUrl,
    coverUrl,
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
}

export async function publishedBusiness(ctx: QueryCtx | MutationCtx, slug: string) {
  const business = await ctx.db
    .query("businesses")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique();
  return business?.published ? business : null;
}
