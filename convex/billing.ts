import { v } from "convex/values";
import { internalMutation, query } from "./_generated/server";
import { findBusiness, requireBusiness } from "./lib/auth";
import {
  entitlementValidator,
  isCurrent,
  isNewer,
  proSubscription,
} from "./lib/billing";

/** The plan shown in the dashboard. */
export const current = query({
  args: {
    /** Only decides what is shown. The agent checks the server's own clock. */
    now: v.number(),
  },
  returns: v.object({
    agentBooking: v.boolean(),
    pro: v.union(v.null(), entitlementValidator.pick("status", "periodEnd")),
  }),
  handler: async (ctx, args) => {
    const { org } = await requireBusiness(ctx);
    const pro = await proSubscription(ctx, org.orgId, args.now);
    return {
      agentBooking: pro !== null && isCurrent(pro, args.now),
      pro: pro && { status: pro.status, periodEnd: pro.periodEnd },
    };
  },
});

/** Only called after the webhook's signature is verified. */
export const saveEntitlement = internalMutation({
  args: { entitlement: entitlementValidator, isUpdate: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { entitlement, isUpdate }) => {
    const saved = await ctx.db
      .query("entitlements")
      .withIndex("by_item", (q) => q.eq("itemId", entitlement.itemId))
      .unique();
    if (saved === null) {
      await ctx.db.insert("entitlements", entitlement);
    } else if (isNewer(entitlement, saved)) {
      // A plain update may not say the item was cancelled. A new period does
      // mean it was renewed.
      const stillCanceled =
        isUpdate &&
        saved.status === "canceled" &&
        entitlement.status === "active" &&
        entitlement.periodEnd === saved.periodEnd;
      await ctx.db.replace("entitlements", saved._id, {
        ...entitlement,
        status: stillCanceled ? "canceled" : entitlement.status,
      });
    }
    return null;
  },
});

/** Nobody can sign in to a deleted organization, so its page comes down. */
export const organizationDeleted = internalMutation({
  args: { orgId: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const business = await findBusiness(ctx, args.orgId);
    if (business !== null) {
      await ctx.db.patch("businesses", business._id, { published: false });
    }
    return null;
  },
});
