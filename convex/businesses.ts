import type { Infer } from "convex/values";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { mutation, query } from "./_generated/server";
import {
  findBusiness,
  getOrg,
  requireBusiness,
  requireOrg,
} from "./lib/auth";
import {
  CATEGORY_PRESETS,
  categoryValidator,
  termsValidator,
  themeValidator,
} from "./lib/categories";
import type { Terms } from "./lib/categories";
import { appError } from "./lib/errors";
import { isCurrency, isTimeZone } from "./lib/locale";
import { DEFAULT_RULES, rulesProblem, rulesValidator } from "./lib/rules";
import { slugProblem } from "./lib/slug";

const businessValidator = v.object({
  _id: v.id("businesses"),
  slug: v.string(),
  name: v.string(),
  category: categoryValidator,
  timezone: v.string(),
  currency: v.string(),
  terms: termsValidator,
  rules: rulesValidator,
  theme: themeValidator,
  published: v.boolean(),
});

function toBusiness(doc: Doc<"businesses">): Infer<typeof businessValidator> {
  return {
    _id: doc._id,
    slug: doc.slug,
    name: doc.name,
    category: doc.category,
    timezone: doc.timezone,
    currency: doc.currency,
    terms: doc.terms,
    rules: doc.rules,
    theme: doc.theme,
    published: doc.published,
  };
}

function cleanText(value: string, label: string, max: number): string {
  const text = value.trim().replace(/\s+/g, " ");
  if (text === "") throw appError("invalid_input", `${label} can't be empty.`);
  if (text.length > max) {
    throw appError("invalid_input", `${label} can be up to ${max} characters.`);
  }
  return text;
}

function cleanTerms(terms: Terms): Terms {
  return {
    staff: cleanText(terms.staff, "Each word", 30),
    staffPlural: cleanText(terms.staffPlural, "Each word", 30),
    booking: cleanText(terms.booking, "Each word", 30),
    bookingPlural: cleanText(terms.bookingPlural, "Each word", 30),
  };
}

async function slugOwner(ctx: QueryCtx | MutationCtx, slug: string) {
  return await ctx.db
    .query("businesses")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique();
}

async function assertSlugFree(
  ctx: MutationCtx,
  slug: string,
  ownId?: Id<"businesses">,
) {
  const problem = slugProblem(slug);
  if (problem === "reserved") {
    throw appError("invalid_input", "That web address is reserved.");
  }
  if (problem === "invalid") {
    throw appError(
      "invalid_input",
      "Use 3 to 40 lowercase letters, numbers and single hyphens.",
    );
  }
  const owner = await slugOwner(ctx, slug);
  if (owner !== null && owner._id !== ownId) {
    throw appError("slug_taken", "That web address is already taken.");
  }
}

function assertLocale(timezone: string, currency: string) {
  if (!isTimeZone(timezone)) {
    throw appError("invalid_input", "Choose a timezone from the list.");
  }
  if (!isCurrency(currency)) {
    throw appError("invalid_input", "Choose a currency from the list.");
  }
}

/** The signed-in organization and its business, or null with no organization. */
export const current = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      orgId: v.string(),
      role: v.union(v.literal("admin"), v.literal("member")),
      business: v.union(v.null(), businessValidator),
    }),
  ),
  handler: async (ctx) => {
    const org = await getOrg(ctx);
    if (org === null) return null;
    const business = await findBusiness(ctx, org.orgId);
    return {
      orgId: org.orgId,
      role: org.role,
      business: business === null ? null : toBusiness(business),
    };
  },
});

/** Early feedback for forms. `create` and `update` check again when saving. */
export const slugStatus = query({
  args: { slug: v.string() },
  returns: v.union(
    v.literal("available"),
    v.literal("taken"),
    v.literal("invalid"),
    v.literal("reserved"),
  ),
  handler: async (ctx, args) => {
    const org = await requireOrg(ctx);
    const problem = slugProblem(args.slug);
    if (problem !== null) return problem;
    const owner = await slugOwner(ctx, args.slug);
    return owner === null || owner.orgId === org.orgId ? "available" : "taken";
  },
});

export const create = mutation({
  args: {
    category: categoryValidator,
    name: v.string(),
    slug: v.string(),
    timezone: v.string(),
    currency: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const org = await requireOrg(ctx, { admin: true });
    if ((await findBusiness(ctx, org.orgId)) !== null) {
      throw appError("already_exists", "This organization is already set up.");
    }
    const name = cleanText(args.name, "Business name", 80);
    await assertSlugFree(ctx, args.slug);
    assertLocale(args.timezone, args.currency);
    const preset = CATEGORY_PRESETS[args.category];
    await ctx.db.insert("businesses", {
      orgId: org.orgId,
      slug: args.slug,
      name,
      category: args.category,
      timezone: args.timezone,
      currency: args.currency,
      terms: preset.terms,
      rules: DEFAULT_RULES,
      theme: preset.theme,
      published: false,
    });
    return null;
  },
});

export const updateDetails = mutation({
  args: {
    name: v.string(),
    slug: v.string(),
    timezone: v.string(),
    currency: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { business } = await requireBusiness(ctx, { admin: true });
    const name = cleanText(args.name, "Business name", 80);
    await assertSlugFree(ctx, args.slug, business._id);
    assertLocale(args.timezone, args.currency);
    await ctx.db.patch("businesses", business._id, {
      name,
      slug: args.slug,
      timezone: args.timezone,
      currency: args.currency,
    });
    return null;
  },
});

export const updateTerms = mutation({
  args: { terms: termsValidator },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { business } = await requireBusiness(ctx, { admin: true });
    await ctx.db.patch("businesses", business._id, {
      terms: cleanTerms(args.terms),
    });
    return null;
  },
});

export const updateRules = mutation({
  args: { rules: rulesValidator },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { business } = await requireBusiness(ctx, { admin: true });
    const problem = rulesProblem(args.rules);
    if (problem !== null) throw appError("invalid_input", problem);
    await ctx.db.patch("businesses", business._id, { rules: args.rules });
    return null;
  },
});

export const setPublished = mutation({
  args: { published: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { business } = await requireBusiness(ctx, { admin: true });
    await ctx.db.patch("businesses", business._id, {
      published: args.published,
    });
    return null;
  },
});
