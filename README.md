# Frontdesk

Online booking for any business that takes appointments: salons, barbershops, dentists, tech support, consultancies. Each business sets up its services, team and hours, gets a page in its own colors, and shares the link. Customers book without an account.

| Plan | Price | Ways to book |
|---|---|---|
| Free | $0 | Booking page |
| Pro | $29 a month | Booking page and an AI chat that finds a time |

This is a development build. Read [docs/launch-notes.md](docs/launch-notes.md) before putting it in front of real customers.

## Built with

Next.js 16, Convex, Clerk (sign-in, organizations and billing), Tailwind CSS 4 and shadcn/ui. The booking agent uses `@convex-dev/agent` and the AI SDK, with free models only.

## Run it

You need Node.js 22 or later, pnpm, a Convex account and a Clerk application with organizations turned on.

```bash
pnpm install
npx convex dev   # first terminal: creates the deployment and pushes convex/
pnpm dev         # second terminal: http://localhost:3000
```

### Settings

In `.env.local`:

| Name | From |
|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk, API keys |
| `CONVEX_DEPLOYMENT`, `NEXT_PUBLIC_CONVEX_URL` | Written by `npx convex dev` |

In Convex. Run `npx convex env set NAME` and paste the value when asked, so it stays out of your shell history:

| Name | From |
|---|---|
| `CLERK_FRONTEND_API_URL` | Clerk, API keys, Frontend API URL |
| `CLERK_WEBHOOK_SIGNING_SECRET` | Clerk, Webhooks: an endpoint at `https://<deployment>.convex.site/clerk-webhook` with the `subscriptionItem.*` and `organization.deleted` events |
| `OPENROUTER_API_KEY` | [OpenRouter](https://openrouter.ai/settings/keys). Don't add credits or a card |
| `NVIDIA_API_KEY` | [NVIDIA](https://build.nvidia.com), a free developer key |

The agent works with either AI key. Without both, the chat says it can't answer and points to the booking page.

Clerk Billing needs a plan for organizations with the slug `pro`.

## How it works

- **Each organization is one business.** `requireBusiness` in `convex/lib/auth.ts` finds it from the signed-in user's token, never from what the browser sends. Admins change settings; members handle bookings.
- **One way to book.** The booking page and the agent both use `createBooking` in `convex/lib/bookings.ts`. It checks the time again inside one transaction, so two people can't take the same slot.
- **Private links.** After booking, a customer gets a link to reschedule or cancel. Only a hash of its secret is stored.
- **Plans.** Clerk tells Convex about subscriptions through a signed webhook. The server checks the plan before every chat message and every booking from the chat.

### The booking agent

| File | What it does |
|---|---|
| `convex/chat.ts` | What customers' browsers can call |
| `convex/agent.ts` | The agent, its two tools and the reply |
| `convex/ai/models.ts` | The free-only model router |
| `convex/ai/instructions.ts` | What the model is told |

- **It can't book.** It finds times and offers one. The customer books it with a form.
- **Contact details stay out of the chat.** The form sends them straight to the booking, and no model sees them.
- **It never costs money.** The router refuses any OpenRouter model that doesn't end in `:free`, and every OpenRouter request sets a maximum price of zero. If OpenRouter fails or runs out, NVIDIA's free developer API takes over.
- **It has limits.** 30 messages a chat, 60 a day per business, and 200 a day and 8 a minute across all businesses. They're in `convex/lib/constants.ts`.

## Checks

```bash
pnpm exec tsc --noEmit
pnpm lint
pnpm build
```
