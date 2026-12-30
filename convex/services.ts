import type { Infer } from "convex/values";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { mutation, query } from "./_generated/server";
import { requireBusiness } from "./lib/auth";
import { CATEGORY_PRESETS } from "./lib/categories";
import {
  MAX_BUFFER_MIN,
  MAX_DURATION_MIN,
  MAX_NAME_LENGTH,
  MAX_PRICE_MINOR,
  MAX_SERVICE_DESCRIPTION_LENGTH,
  MIN_DURATION_MIN,
} from "./lib/constants";
import { appError } from "./lib/errors";
import schema from "./schema";

const serviceFields = schema.tables.services.validator.pick(
  "name",
  "description",
  "durationMin",
  "bufferMin",
  "priceMinor",
);

function cleanName(value: string): string {
  const text = value.trim().replace(/\s+/g, " ");
  if (text === "") throw appError("invalid_input", "Service name can't be empty.");
  if (text.length > MAX_NAME_LENGTH) {
    throw appError(
      "invalid_input",
      `Service name can be up to ${MAX_NAME_LENGTH} characters.`,
    );
  }
  return text;
}

function cleanDescription(value: string): string {
  const text = value.trim().replace(/\s+/g, " ");
  if (text.length > MAX_SERVICE_DESCRIPTION_LENGTH) {
    throw appError(
      "invalid_input",
      `Description can be up to ${MAX_SERVICE_DESCRIPTION_LENGTH} characters.`,
    );
  }
  return text;
}

function cleanDuration(value: number): number {
  if (
    !Number.isInteger(value) ||
    value < MIN_DURATION_MIN ||
    value > MAX_DURATION_MIN
  ) {
    throw appError(
      "invalid_input",
      `Duration must be between ${MIN_DURATION_MIN} minutes and ${MAX_DURATION_MIN / 60} hours.`,
    );
  }
  return value;
}

function cleanBuffer(value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > MAX_BUFFER_MIN) {
    throw appError(
      "invalid_input",
      `Buffer must be between 0 and ${MAX_BUFFER_MIN} minutes.`,
    );
  }
  return value;
}

function cleanPrice(value: number): number {
  if (!Number.isInteger(value) || value < 0) {
    throw appError("invalid_input", "Price can't be negative.");
  }
  if (value > MAX_PRICE_MINOR) {
    throw appError("invalid_input", "That price is too large.");
  }
  return value;
}

function cleanServiceFields(args: Infer<typeof serviceFields>) {
  return {
    name: cleanName(args.name),
    description: cleanDescription(args.description),
    durationMin: cleanDuration(args.durationMin),
    bufferMin: cleanBuffer(args.bufferMin),
    priceMinor: cleanPrice(args.priceMinor),
  };
}

async function listDocs(
  ctx: QueryCtx | MutationCtx,
  businessId: Id<"businesses">,
) {
  return await ctx.db
    .query("services")
    .withIndex("by_business", (q) => q.eq("businessId", businessId))
    .collect();
}

async function ownedService(
  ctx: MutationCtx,
  serviceId: Id<"services">,
  businessId: Id<"businesses">,
) {
  const service = await ctx.db.get("services", serviceId);
  if (service === null || service.businessId !== businessId) {
    throw appError("not_found", "That service no longer exists.");
  }
  return service;
}

export const list = query({
  args: {},
  returns: v.array(schema.doc("services")),
  handler: async (ctx) => {
    const { business } = await requireBusiness(ctx);
    return await listDocs(ctx, business._id);
  },
});

export const create = mutation({
  args: serviceFields.fields,
  returns: v.id("services"),
  handler: async (ctx, args) => {
    const { business } = await requireBusiness(ctx, { admin: true });
    const fields = cleanServiceFields(args);
    const services = await listDocs(ctx, business._id);
    const order =
      services.reduce((max, service) => Math.max(max, service.order), -1) + 1;
    return await ctx.db.insert("services", {
      businessId: business._id,
      ...fields,
      active: true,
      order,
    });
  },
});

export const update = mutation({
  args: {
    serviceId: v.id("services"),
    ...serviceFields.fields,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { business } = await requireBusiness(ctx, { admin: true });
    await ownedService(ctx, args.serviceId, business._id);
    const fields = cleanServiceFields(args);
    await ctx.db.patch("services", args.serviceId, fields);
    return null;
  },
});

export const setActive = mutation({
  args: { serviceId: v.id("services"), active: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { business } = await requireBusiness(ctx, { admin: true });
    await ownedService(ctx, args.serviceId, business._id);
    await ctx.db.patch("services", args.serviceId, { active: args.active });
    return null;
  },
});

/** Stored services are deactivated, never deleted, so old bookings keep their snapshot. */
export const move = mutation({
  args: {
    serviceId: v.id("services"),
    direction: v.union(v.literal("up"), v.literal("down")),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { business } = await requireBusiness(ctx, { admin: true });
    await ownedService(ctx, args.serviceId, business._id);
    const services = await listDocs(ctx, business._id);
    const index = services.findIndex((service) => service._id === args.serviceId);
    const target = args.direction === "up" ? index - 1 : index + 1;
    if (index < 0 || target < 0 || target >= services.length) return null;
    const reordered = [...services];
    [reordered[index], reordered[target]] = [
      reordered[target],
      reordered[index],
    ];
    for (let position = 0; position < reordered.length; position += 1) {
      const service = reordered[position];
      if (service.order !== position) {
        await ctx.db.patch("services", service._id, { order: position });
      }
    }
    return null;
  },
});

export const addSamples = mutation({
  args: {},
  returns: v.object({ added: v.number() }),
  handler: async (ctx) => {
    const { business } = await requireBusiness(ctx, { admin: true });
    const services = await listDocs(ctx, business._id);
    const existing = new Set(
      services.map((service) => service.name.trim().toLowerCase()),
    );
    let order =
      services.reduce((max, service) => Math.max(max, service.order), -1) + 1;
    let added = 0;
    for (const sample of CATEGORY_PRESETS[business.category].sampleServices) {
      const key = sample.name.trim().toLowerCase();
      if (existing.has(key)) continue;
      await ctx.db.insert("services", {
        businessId: business._id,
        name: sample.name,
        description: "",
        durationMin: sample.durationMin,
        bufferMin: sample.bufferMin,
        priceMinor: 0,
        active: true,
        order,
      });
      existing.add(key);
      order += 1;
      added += 1;
    }
    return { added };
  },
});
