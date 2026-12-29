import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { appError } from "./errors";

export type OrgRole = "admin" | "member";
export type OrgIdentity = { userId: string; orgId: string; role: OrgRole };

/**
 * Reads the active organization from the verified Clerk session token, where
 * it arrives as `o: { id, rol, slg }`. Any role other than admin is a member.
 */
export async function getOrg(
  ctx: QueryCtx | MutationCtx,
): Promise<OrgIdentity | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (identity === null) return null;
  const org: unknown = identity.o;
  if (typeof org !== "object" || org === null) return null;
  const { id, rol } = org as { id?: unknown; rol?: unknown };
  if (typeof id !== "string" || id === "") return null;
  return {
    userId: identity.subject,
    orgId: id,
    role: rol === "admin" ? "admin" : "member",
  };
}

export async function requireOrg(
  ctx: QueryCtx | MutationCtx,
  options: { admin?: boolean } = {},
): Promise<OrgIdentity> {
  const org = await getOrg(ctx);
  if (org === null) {
    if ((await ctx.auth.getUserIdentity()) === null) {
      throw appError("unauthenticated", "Sign in to continue.");
    }
    throw appError("no_organization", "Choose an organization to continue.");
  }
  if (options.admin && org.role !== "admin") {
    throw appError("admin_only", "Only an admin can change this.");
  }
  return org;
}

export async function findBusiness(
  ctx: QueryCtx | MutationCtx,
  orgId: string,
): Promise<Doc<"businesses"> | null> {
  return await ctx.db
    .query("businesses")
    .withIndex("by_orgId", (q) => q.eq("orgId", orgId))
    .unique();
}

/**
 * The only way a signed-in function may learn which business it works on.
 * Never accept a business or organization ID from the client instead.
 */
export async function requireBusiness(
  ctx: QueryCtx | MutationCtx,
  options: { admin?: boolean } = {},
): Promise<{ org: OrgIdentity; business: Doc<"businesses"> }> {
  const org = await requireOrg(ctx, options);
  const business = await findBusiness(ctx, org.orgId);
  if (business === null) {
    throw appError("no_business", "Set up your business first.");
  }
  return { org, business };
}
