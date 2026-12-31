import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireBusiness } from "./lib/auth";
import {
  cleanContent,
  cleanTheme,
  contentValidator,
  imageBlob,
} from "./lib/brand";
import { themeValidator } from "./lib/categories";
import { publicPage, publicPageValidator } from "./lib/page";

/** The public page as customers will see it, even before it's published. */
export const page = query({
  args: {},
  returns: publicPageValidator,
  handler: async (ctx) => {
    const { business } = await requireBusiness(ctx);
    return await publicPage(ctx, business);
  },
});

/** A new image, null to remove it, or nothing to keep the current one. */
const imageArg = v.optional(v.union(v.bytes(), v.null()));

/** Everything goes public together, or not at all. */
export const save = mutation({
  args: {
    theme: themeValidator,
    content: contentValidator,
    logo: imageArg,
    cover: imageArg,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { business } = await requireBusiness(ctx, { admin: true });
    const theme = cleanTheme(args.theme);
    const content = cleanContent(args.content);

    const images = { logoId: business.logoId, coverId: business.coverId };
    for (const [kind, key] of [
      ["logo", "logoId"],
      ["cover", "coverId"],
    ] as const) {
      const file = args[kind];
      if (file === undefined) continue;
      const blob = file && imageBlob(kind, file);
      const old = images[key];
      images[key] = blob ? await ctx.storage.store(blob) : undefined;
      if (old !== undefined) await ctx.storage.delete(old);
    }

    await ctx.db.patch("businesses", business._id, {
      theme,
      content,
      ...images,
    });
    return null;
  },
});
