import {
  Agent,
  createTool,
  hasSuccessfulToolCall,
  stepCountIs,
} from "@convex-dev/agent";
import { v } from "convex/values";
import { z } from "zod";
import { components, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  internalAction,
  internalMutation,
  internalQuery,
  type ActionCtx,
} from "./_generated/server";
import { instructions } from "./ai/instructions";
import { bookingModel, NoModelError } from "./ai/models";
import { addDaysToDateString, timeStringInZone } from "./lib/availability";
import { findSlots } from "./lib/bookings";
import {
  currentOffer,
  freeTimes,
  namedDay,
  offerValidator,
  openChat,
  requestValidator,
  resolveRequest,
} from "./lib/chats";
import {
  AGENT_LOOKAHEAD_DAYS,
  AGENT_SEARCH_DAYS,
  REPLY_CONTEXT_MESSAGES,
  REPLY_MAX_MS,
  REPLY_MAX_STEPS,
  REPLY_MAX_TOKENS,
} from "./lib/constants";
import { publicPage, publicPageValidator } from "./lib/page";
import schema from "./schema";

/*
 * The booking agent. Its two tools are tied to one chat, and so to one
 * business, before the model runs. Neither can write a booking: the most the
 * model can do is offer a time, which the customer then books with a form.
 */
const closed = { problem: "This page has stopped taking bookings." };
const problemValidator = v.object({ problem: v.string() });

export const context = internalQuery({
  args: { chatId: v.id("chats") },
  returns: v.union(
    v.null(),
    v.object({
      page: publicPageValidator,
      offer: v.union(offerValidator, v.null()),
    }),
  ),
  handler: async (ctx, args) => {
    const open = await openChat(ctx, args.chatId);
    if (open === null) return null;
    const { chat, business } = open;
    return {
      page: await publicPage(ctx, business),
      offer:
        chat.proposal &&
        (await currentOffer(ctx, business, chat.proposal, Date.now())),
    };
  },
});

export const times = internalQuery({
  args: { chatId: v.id("chats"), ...requestValidator.fields, days: v.number() },
  returns: v.union(
    problemValidator,
    v.object({
      freeTimes: v.array(
        v.object({ day: v.string(), times: v.array(v.string()) }),
      ),
      /** Only looked for when nothing asked about is free. */
      nextFreeDay: v.union(v.string(), v.null()),
    }),
  ),
  handler: async (ctx, { chatId, days, ...request }) => {
    const open = await openChat(ctx, chatId);
    if (open === null) return closed;
    const { business } = open;
    const found = await resolveRequest(ctx, business, request);
    if (found.problem !== undefined) return { problem: found.problem };
    const search = { ...found, now: Date.now() };
    const free = freeTimes(
      await findSlots(ctx, business, { ...search, from: request.date, days }),
      business.timezone,
    );
    if (free.length > 0) return { freeTimes: free, nextFreeDay: null };
    const later = await findSlots(ctx, business, {
      ...search,
      from: addDaysToDateString(request.date, days),
      days: AGENT_LOOKAHEAD_DAYS,
    });
    const next = later.find((day) => day.slots.length > 0);
    return { freeTimes: [], nextFreeDay: next ? namedDay(next.date) : null };
  },
});

export const propose = internalMutation({
  args: {
    chatId: v.id("chats"),
    ...requestValidator.fields,
    time: v.string(),
  },
  returns: v.union(
    // `timeTaken`: the request was clear, but the time isn't free.
    problemValidator.extend({ timeTaken: v.boolean() }),
    v.null(),
  ),
  handler: async (ctx, { chatId, time, ...request }) => {
    const open = await openChat(ctx, chatId);
    if (open === null) return { ...closed, timeTaken: false };
    const { business } = open;
    const found = await resolveRequest(ctx, business, request);
    if (found.problem !== undefined) {
      return { problem: found.problem, timeTaken: false };
    }
    const [day] = await findSlots(ctx, business, {
      ...found,
      from: request.date,
      days: 1,
      now: Date.now(),
    });
    const slot = day.slots.find(
      (option) => timeStringInZone(option.startsAt, business.timezone) === time,
    );
    if (!slot) {
      const [free] = freeTimes([day], business.timezone);
      return {
        timeTaken: true,
        problem: `${time} isn't free on ${namedDay(request.date)}. ${free ? `Free that day: ${free.times.join(", ")}.` : "Nothing is free that day. Call findTimes for other days."}`,
      };
    }
    await ctx.db.patch("chats", chatId, {
      proposal: {
        serviceId: found.service._id,
        staffId: found.staffId,
        startsAt: slot.startsAt,
      },
    });
    return null;
  },
});

export const finish = internalMutation({
  args: {
    chatId: v.id("chats"),
    problem: schema.tables.chats.validator.fields.problem,
  },
  returns: v.null(),
  handler: async (ctx, { chatId, problem }) => {
    const chat = await ctx.db.get("chats", chatId);
    if (chat) {
      await ctx.db.patch("chats", chatId, { replyingSince: null, problem });
    }
    return null;
  },
});

function bookingTools(ctx: ActionCtx, chatId: Id<"chats">) {
  const request = {
    service: z.string().describe("The service's name, exactly as listed."),
    staff: z
      .string()
      .nullish()
      .describe("One person's name, exactly as listed. Leave out for anyone."),
  };
  // Another time is the customer's choice, never the model's.
  let mustAsk = false;
  return {
    findTimes: createTool({
      description: "Look up the free start times for a service.",
      inputSchema: z.object({
        ...request,
        date: z.string().describe("The first day to look at, as YYYY-MM-DD."),
        days: z
          .number()
          .int()
          .min(1)
          .max(AGENT_SEARCH_DAYS)
          .nullish()
          .describe("How many days to look at. 1 if left out."),
      }),
      execute: async (_, { staff, days, ...input }) =>
        await ctx.runQuery(internal.agent.times, {
          ...input,
          chatId,
          staff: staff ?? null,
          days: days ?? 1,
        }),
    }),
    proposeBooking: createTool({
      description:
        "Show the customer a card with one service and time. It doesn't book anything: they do that on the card.",
      inputSchema: z.object({
        ...request,
        date: z.string().describe("The day, as YYYY-MM-DD."),
        time: z.string().describe("A free start time, as 24-hour HH:MM."),
      }),
      execute: async (_, { staff, ...input }) => {
        if (mustAsk) {
          throw new Error(
            "Don't offer another time yet. Tell the customer their time isn't free, suggest others, and wait for their answer.",
          );
        }
        const failed = await ctx.runMutation(internal.agent.propose, {
          ...input,
          chatId,
          staff: staff ?? null,
        });
        // A thrown error goes back to the model, which can then try again.
        if (failed) {
          mustAsk = failed.timeTaken;
          throw new Error(failed.problem);
        }
        return "The card is on the customer's screen.";
      },
    }),
  };
}

export const reply = internalAction({
  args: { chatId: v.id("chats"), threadId: v.string(), messageId: v.string() },
  returns: v.null(),
  handler: async (ctx, { chatId, threadId, messageId }) => {
    let problem: "limit" | "failed" | null = null;
    try {
      const found = await ctx.runQuery(internal.agent.context, { chatId });
      if (found === null) throw new Error("This chat is closed.");
      const now = Date.now();
      const agent = new Agent(components.agent, {
        name: "Booking agent",
        languageModel: bookingModel(),
        instructions: instructions(found, now),
        tools: bookingTools(ctx, chatId),
        // The card speaks for itself, so a proposal ends the reply.
        stopWhen: [
          stepCountIs(REPLY_MAX_STEPS),
          hasSuccessfulToolCall("proposeBooking"),
        ],
        contextOptions: { recentMessages: REPLY_CONTEXT_MESSAGES },
      });
      let failure: unknown;
      const result = await agent.streamText(
        ctx,
        { threadId },
        {
          promptMessageId: messageId,
          maxOutputTokens: REPLY_MAX_TOKENS,
          // Another provider is tried instead of the same one again.
          maxRetries: 0,
          timeout: { totalMs: REPLY_MAX_MS },
          // A failed stream still resolves. This also replaces the default
          // handler, which would log the customer's messages.
          onError: ({ error }) => {
            failure = error;
          },
        },
        { saveStreamDeltas: { chunking: "word", throttleMs: 150 } },
      );
      if (failure) throw failure;
      const [text, steps] = await Promise.all([result.text, result.steps]);
      const proposed = steps.some((step) =>
        step.toolResults.some((tool) => tool.toolName === "proposeBooking"),
      );
      if (text.trim() === "" && !proposed) throw new Error("Empty reply");
    } catch (error) {
      const limited = error instanceof NoModelError && error.limited;
      problem = limited ? "limit" : "failed";
      // Only the kind of error: its text can hold what the customer wrote.
      console.error(
        `No reply (${error instanceof Error ? error.name : "unknown"})`,
      );
    }
    await ctx.runMutation(internal.agent.finish, { chatId, problem });
    return null;
  },
});
