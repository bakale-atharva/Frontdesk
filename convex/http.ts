import { verifyWebhook, type WebhookEvent } from "@clerk/backend/webhooks";
import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { CLERK_WEBHOOK_PATH } from "./lib/constants";

const http = httpRouter();

http.route({
  path: CLERK_WEBHOOK_PATH,
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const signingSecret = process.env.CLERK_WEBHOOK_SIGNING_SECRET;
    if (!signingSecret) {
      console.error("CLERK_WEBHOOK_SIGNING_SECRET is not set.");
      return new Response("Not configured", { status: 500 });
    }
    let event: WebhookEvent;
    try {
      event = await verifyWebhook(request, { signingSecret });
    } catch {
      return new Response("Invalid signature", { status: 400 });
    }

    switch (event.type) {
      case "subscriptionItem.created":
      case "subscriptionItem.updated":
      case "subscriptionItem.active":
      case "subscriptionItem.canceled":
      case "subscriptionItem.upcoming":
      case "subscriptionItem.ended":
      case "subscriptionItem.abandoned":
      case "subscriptionItem.incomplete":
      case "subscriptionItem.pastDue": {
        const { id, payer, plan, status, period_end, canceled_at } = event.data;
        // Clerk leaves a cancelled item "active" until its period ends.
        const canceled =
          event.type === "subscriptionItem.canceled" || Boolean(canceled_at);
        if (payer?.organization_id && plan) {
          await ctx.runMutation(internal.billing.saveEntitlement, {
            entitlement: {
              orgId: payer.organization_id,
              itemId: id,
              plan: plan.slug,
              status: canceled && status === "active" ? "canceled" : status,
              periodEnd: period_end ?? null,
              updatedAt: event.timestamp,
            },
            isUpdate: event.type === "subscriptionItem.updated",
          });
        }
        break;
      }
      case "organization.deleted":
        if (event.data.id) {
          await ctx.runMutation(internal.billing.organizationDeleted, {
            orgId: event.data.id,
          });
        }
        break;
    }
    return new Response(null, { status: 200 });
  }),
});

export default http;
