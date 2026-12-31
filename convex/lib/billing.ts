import { v, type Infer } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { MAX_ENTITLEMENTS, PRO_PLAN, SUBSCRIPTION_STATUSES } from "./constants";

/** One Clerk subscription item: an organization's time on one plan. */
export const entitlementValidator = v.object({
  orgId: v.string(),
  itemId: v.string(),
  plan: v.string(),
  status: v.union(...SUBSCRIPTION_STATUSES.map((status) => v.literal(status))),
  periodEnd: v.union(v.number(), v.null()),
  /** When Clerk's event happened, not when it arrived. */
  updatedAt: v.number(),
});
export type Entitlement = Infer<typeof entitlementValidator>;

/**
 * Events can repeat and arrive out of order. When two share a timestamp, the
 * one further along in a subscription's life is the later one.
 */
export function isNewer(next: Entitlement, saved: Entitlement): boolean {
  if (next.updatedAt !== saved.updatedAt) {
    return next.updatedAt > saved.updatedAt;
  }
  return (
    SUBSCRIPTION_STATUSES.indexOf(next.status) >
    SUBSCRIPTION_STATUSES.indexOf(saved.status)
  );
}

/** Cancelling keeps the plan until the time already paid for runs out. */
export function isCurrent(entitlement: Entitlement, now: number): boolean {
  if (entitlement.status === "active") return true;
  return (
    entitlement.status === "canceled" &&
    entitlement.periodEnd !== null &&
    entitlement.periodEnd > now
  );
}

/** The newest Pro subscription, or null if there has never been one. */
export async function proSubscription(
  ctx: QueryCtx | MutationCtx,
  orgId: string,
  now: number,
) {
  const items = await ctx.db
    .query("entitlements")
    .withIndex("by_org_plan", (q) => q.eq("orgId", orgId).eq("plan", PRO_PLAN))
    .order("desc")
    .take(MAX_ENTITLEMENTS);
  return items.find((item) => isCurrent(item, now)) ?? items[0] ?? null;
}

/**
 * Whether customers of this business may use the booking agent. Anonymous
 * visitors have no Clerk session, so this reads what the webhook saved.
 * Pass the server's clock wherever the answer grants access.
 */
export async function hasAgentBooking(
  ctx: QueryCtx | MutationCtx,
  orgId: string,
  now: number,
): Promise<boolean> {
  const pro = await proSubscription(ctx, orgId, now);
  return pro !== null && isCurrent(pro, now);
}
