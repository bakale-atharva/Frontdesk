import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { mutation, query } from "./_generated/server";
import { requireBusiness } from "./lib/auth";
import {
  MAX_NAME_LENGTH,
  MAX_SERVICES_PER_STAFF,
  MAX_STAFF_BIO_LENGTH,
  MAX_STAFF_TITLE_LENGTH,
} from "./lib/constants";
import { appError } from "./lib/errors";
import schema from "./schema";

const staffFields = {
  ...schema.tables.staff.validator.pick("name", "title", "bio").fields,
  serviceIds: v.array(v.id("services")),
};

function cleanName(value: string): string {
  const text = value.trim().replace(/\s+/g, " ");
  if (text === "") throw appError("invalid_input", "Name can't be empty.");
  if (text.length > MAX_NAME_LENGTH) {
    throw appError(
      "invalid_input",
      `Name can be up to ${MAX_NAME_LENGTH} characters.`,
    );
  }
  return text;
}

function cleanTitle(value: string): string {
  const text = value.trim().replace(/\s+/g, " ");
  if (text.length > MAX_STAFF_TITLE_LENGTH) {
    throw appError(
      "invalid_input",
      `Title can be up to ${MAX_STAFF_TITLE_LENGTH} characters.`,
    );
  }
  return text;
}

function cleanBio(value: string): string {
  const text = value.trim().replace(/\s+/g, " ");
  if (text.length > MAX_STAFF_BIO_LENGTH) {
    throw appError(
      "invalid_input",
      `Bio can be up to ${MAX_STAFF_BIO_LENGTH} characters.`,
    );
  }
  return text;
}

async function listDocs(
  ctx: QueryCtx | MutationCtx,
  businessId: Id<"businesses">,
) {
  return await ctx.db
    .query("staff")
    .withIndex("by_business", (q) => q.eq("businessId", businessId))
    .collect();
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

async function cleanServiceIds(
  ctx: MutationCtx,
  businessId: Id<"businesses">,
  serviceIds: Id<"services">[],
): Promise<Id<"services">[]> {
  const unique = [...new Set(serviceIds)];
  if (unique.length > MAX_SERVICES_PER_STAFF) {
    throw appError("invalid_input", "Choose fewer services.");
  }
  for (const serviceId of unique) {
    const service = await ctx.db.get("services", serviceId);
    if (service === null || service.businessId !== businessId) {
      throw appError("not_found", "That service no longer exists.");
    }
  }
  return unique;
}

/** The team, and which services each person offers. */
export const list = query({
  args: {},
  returns: v.object({
    staff: v.array(schema.doc("staff")),
    assignments: v.array(schema.doc("staffServices")),
  }),
  handler: async (ctx) => {
    const { business } = await requireBusiness(ctx);
    return {
      staff: await listDocs(ctx, business._id),
      assignments: await ctx.db
        .query("staffServices")
        .withIndex("by_business", (q) => q.eq("businessId", business._id))
        .collect(),
    };
  },
});

export const create = mutation({
  args: staffFields,
  returns: v.id("staff"),
  handler: async (ctx, args) => {
    const { business } = await requireBusiness(ctx, { admin: true });
    const name = cleanName(args.name);
    const title = cleanTitle(args.title);
    const bio = cleanBio(args.bio);
    const serviceIds = await cleanServiceIds(ctx, business._id, args.serviceIds);
    const staff = await listDocs(ctx, business._id);
    const order =
      staff.reduce((max, person) => Math.max(max, person.order), -1) + 1;
    const staffId = await ctx.db.insert("staff", {
      businessId: business._id,
      name,
      title,
      bio,
      photoId: null,
      active: true,
      order,
    });
    for (const serviceId of serviceIds) {
      await ctx.db.insert("staffServices", {
        businessId: business._id,
        staffId,
        serviceId,
      });
    }
    return staffId;
  },
});

export const update = mutation({
  args: {
    staffId: v.id("staff"),
    ...staffFields,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { business } = await requireBusiness(ctx, { admin: true });
    await ownedStaff(ctx, args.staffId, business._id);
    const name = cleanName(args.name);
    const title = cleanTitle(args.title);
    const bio = cleanBio(args.bio);
    const serviceIds = await cleanServiceIds(ctx, business._id, args.serviceIds);
    await ctx.db.patch("staff", args.staffId, { name, title, bio });
    const existing = await ctx.db
      .query("staffServices")
      .withIndex("by_staff", (q) => q.eq("staffId", args.staffId))
      .collect();
    for (const assignment of existing) {
      await ctx.db.delete("staffServices", assignment._id);
    }
    for (const serviceId of serviceIds) {
      await ctx.db.insert("staffServices", {
        businessId: business._id,
        staffId: args.staffId,
        serviceId,
      });
    }
    return null;
  },
});

export const setActive = mutation({
  args: { staffId: v.id("staff"), active: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { business } = await requireBusiness(ctx, { admin: true });
    await ownedStaff(ctx, args.staffId, business._id);
    await ctx.db.patch("staff", args.staffId, { active: args.active });
    return null;
  },
});

export const move = mutation({
  args: {
    staffId: v.id("staff"),
    direction: v.union(v.literal("up"), v.literal("down")),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { business } = await requireBusiness(ctx, { admin: true });
    await ownedStaff(ctx, args.staffId, business._id);
    const staff = await listDocs(ctx, business._id);
    const index = staff.findIndex((person) => person._id === args.staffId);
    const target = args.direction === "up" ? index - 1 : index + 1;
    if (index < 0 || target < 0 || target >= staff.length) return null;
    const reordered = [...staff];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    for (let position = 0; position < reordered.length; position += 1) {
      const person = reordered[position];
      if (person.order !== position) {
        await ctx.db.patch("staff", person._id, { order: position });
      }
    }
    return null;
  },
});
