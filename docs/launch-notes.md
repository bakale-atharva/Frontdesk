# Before a real launch

Frontdesk is a development build. These things must change before real businesses and customers use it.

## Blockers

### The booking agent's models

- **NVIDIA's free API is for development.** Its terms exclude serving real end users. Remove `NVIDIA_API_KEY`, or get a licence that covers production.
- **OpenRouter's free models are small and unreliable.** An account without credits gets 50 requests a day and 20 a minute, for every business together. A reply takes one to three, so expect about 15 to 25 replies a day. When tested on December 31, 2026, one of the three free models answered reliably.
- **Free models may keep or train on what customers write.** The chat says so, but a real launch needs a provider that doesn't.

Moving to a paid model means changing the model lists in `convex/lib/constants.ts` and, on purpose, the two protections in `convex/ai/models.ts`: `freeModel` and the maximum price of zero. Set a spending limit with the provider first.

### Taking payments

- **Clerk Billing doesn't support live payments in India.** The plans here only work with Clerk's test gateway. Selling from India needs another payment provider, or a business in a supported country. Check Clerk's current list first.
- If the provider changes, only `convex/http.ts`, `convex/billing.ts` and the pricing table depend on Clerk Billing. Everything else asks `hasAgentBooking`.

## Also needed

- **Clerk production instance**, with its own keys, organization settings, `pro` plan and webhook endpoint.
- **Convex production deployment**, with its own settings. Check the plan: Free stops at its limits, while Starter bills for going over them.
- **Emails.** Customers only see their private link on the confirmation page. If they lose it, they have to contact the business.
- **Deleting old chats.** Messages stay in the database. Decide how long to keep them, then delete older ones with a scheduled job.
- **A privacy policy and terms** that cover customers' contact details and the AI chat.
- **Protection from bots.** Convex functions don't see visitors' IP addresses, so limits are per email, per chat and per business. One person can open many chats and use up a business's messages for the day. A CAPTCHA or bot check in front of the page would stop that.
