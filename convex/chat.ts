import {
  createThread,
  listUIMessages,
  saveMessage,
  syncStreams,
  vStreamArgs,
  vStreamUIMessagesReturnValue,
} from "@convex-dev/agent";
import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { components, internal } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import { createBooking, hashToken } from "./lib/bookings";
import {
  chatBusiness,
  chatByToken,
  currentOffer,
  offerValidator,
} from "./lib/chats";
import {
  BOOKING_TOKEN_PATTERN,
  MAX_CHAT_MESSAGES,
  MAX_CHAT_TEXT_LENGTH,
  REPLY_STALE_MS,
} from "./lib/constants";
import { appError } from "./lib/errors";
import { limits } from "./lib/limits";
import schema from "./schema";

/*
 * Open to anonymous visitors, like portal.ts. A chat is opened by the secret
 * in the customer's browser tab, never by an ID.
 */
const unavailable = () =>
  appError(
    "chat_unavailable",
    "The chat isn't available right now. You can still book on this page.",
  );

/** null when this page has no chat: unknown, unpublished, or not on Pro. */
export const state = query({
  args: {
    slug: v.string(),
    token: v.string(),
    /** Only decides what is shown. Sending uses the server's own clock. */
    now: v.number(),
  },
  returns: v.union(
    v.null(),
    v.object({
      /** null until the first message. */
      threadId: v.union(v.string(), v.null()),
      replying: v.boolean(),
      problem: schema.tables.chats.validator.fields.problem,
      messagesLeft: v.number(),
      offer: v.union(offerValidator, v.null()),
    }),
  ),
  handler: async (ctx, { slug, token, now }) => {
    if (!Number.isSafeInteger(now)) return null;
    const business = await chatBusiness(ctx, slug, now);
    if (business === null) return null;
    const chat = await chatByToken(ctx, token);
    if (chat === null || chat.businessId !== business._id) {
      return {
        threadId: null,
        replying: false,
        problem: null,
        messagesLeft: MAX_CHAT_MESSAGES,
        offer: null,
      };
    }
    return {
      threadId: chat.threadId,
      replying:
        chat.replyingSince !== null &&
        chat.replyingSince > now - REPLY_STALE_MS,
      problem: chat.problem,
      messagesLeft: Math.max(0, MAX_CHAT_MESSAGES - chat.messageCount),
      offer:
        chat.proposal &&
        (await currentOffer(ctx, business, chat.proposal, now)),
    };
  },
});

export const messages = query({
  args: {
    token: v.string(),
    threadId: v.string(),
    paginationOpts: paginationOptsValidator,
    streamArgs: vStreamArgs,
  },
  returns: vStreamUIMessagesReturnValue,
  handler: async (ctx, { token, ...args }) => {
    const chat = await chatByToken(ctx, token);
    if (chat === null || chat.threadId !== args.threadId) {
      throw appError("not_found", "We couldn't find that chat.");
    }
    const page = await listUIMessages(ctx, components.agent, args);
    const streams = await syncStreams(ctx, components.agent, args);
    return { ...page, streams };
  },
});

export const send = mutation({
  args: { slug: v.string(), token: v.string(), text: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const now = Date.now();
    const text = args.text.trim();
    if (text === "" || text.length > MAX_CHAT_TEXT_LENGTH) {
      throw appError(
        "invalid_input",
        `Write a message of up to ${MAX_CHAT_TEXT_LENGTH} characters.`,
      );
    }
    if (!BOOKING_TOKEN_PATTERN.test(args.token)) {
      throw appError("invalid_input", "Reload the page and try again.");
    }
    const business = await chatBusiness(ctx, args.slug, now);
    if (business === null) throw unavailable();
    const chat = await chatByToken(ctx, args.token);
    if (chat !== null) {
      if (chat.businessId !== business._id) throw unavailable();
      if (
        chat.replyingSince !== null &&
        chat.replyingSince > now - REPLY_STALE_MS
      ) {
        throw appError("rate_limited", "Please wait for the reply first.");
      }
      if (chat.messageCount >= MAX_CHAT_MESSAGES) {
        throw appError(
          "rate_limited",
          "This chat has reached its limit. You can still book on this page.",
        );
      }
    }
    // Throwing undoes the whole mutation, so a refused message uses no quota.
    const perMinute = await limits.limit(ctx, "chatPerMinute");
    if (!perMinute.ok) {
      throw appError(
        "rate_limited",
        "The chat is busy. Try again in a minute, or book on this page.",
      );
    }
    const perBusiness = await limits.limit(ctx, "chatPerBusiness", {
      key: business._id,
    });
    const perDay = await limits.limit(ctx, "chatPerDay");
    if (!perBusiness.ok || !perDay.ok) {
      throw appError(
        "rate_limited",
        "The chat has reached its limit for today. You can still book on this page.",
      );
    }

    const threadId =
      chat?.threadId ?? (await createThread(ctx, components.agent));
    const started = { threadId, replyingSince: now, problem: null };
    const chatId =
      chat?._id ??
      (await ctx.db.insert("chats", {
        ...started,
        businessId: business._id,
        tokenHash: await hashToken(args.token),
        messageCount: 1,
        proposal: null,
      }));
    if (chat) {
      await ctx.db.patch("chats", chatId, {
        ...started,
        messageCount: chat.messageCount + 1,
      });
    }
    const { messageId } = await saveMessage(ctx, components.agent, {
      threadId,
      prompt: text,
    });
    await ctx.scheduler.runAfter(0, internal.agent.reply, {
      chatId,
      threadId,
      messageId,
    });
    return null;
  },
});

/** Closes the confirm card. */
export const dismiss = mutation({
  args: { token: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const chat = await chatByToken(ctx, args.token);
    if (chat) await ctx.db.patch("chats", chat._id, { proposal: null });
    return null;
  },
});

/**
 * Books what the card shows. The customer's details come straight from the
 * form and are never added to the chat, so no model sees them.
 */
export const book = mutation({
  args: {
    slug: v.string(),
    chatToken: v.string(),
    startsAt: v.number(),
    serviceId: v.id("services"),
    staffId: v.union(v.id("staff"), v.null()),
    customer: schema.tables.bookings.validator.fields.customer,
    token: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, { slug, chatToken, ...input }) => {
    const business = await chatBusiness(ctx, slug, Date.now());
    if (business === null) throw unavailable();
    const chat = await chatByToken(ctx, chatToken);
    const offered = chat?.businessId === business._id ? chat.proposal : null;
    // The agent may have offered something else since the form was opened.
    if (
      !offered ||
      offered.serviceId !== input.serviceId ||
      offered.staffId !== input.staffId ||
      offered.startsAt !== input.startsAt
    ) {
      throw appError(
        "invalid_input",
        "That offer has changed. Check the card and try again.",
      );
    }
    await createBooking(ctx, business, { ...input, source: "agent" });
    return null;
  },
});
