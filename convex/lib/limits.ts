import { DAY, HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { components } from "../_generated/api";
import {
  CHATS_PER_BUSINESS_DAY,
  CHATS_PER_DAY,
  CHATS_PER_MINUTE,
} from "./constants";

/**
 * Convex mutations don't see the visitor's IP address, so public booking is
 * limited per email and per business instead.
 */
export const limits = new RateLimiter(components.rateLimiter, {
  bookPerEmail: { kind: "token bucket", rate: 5, period: HOUR, capacity: 5 },
  bookPerBusiness: {
    kind: "token bucket",
    rate: 60,
    period: HOUR,
    capacity: 60,
  },
  // Chat messages. Every business shares the account's free model quota.
  chatPerBusiness: {
    kind: "fixed window",
    rate: CHATS_PER_BUSINESS_DAY,
    period: DAY,
  },
  chatPerDay: { kind: "fixed window", rate: CHATS_PER_DAY, period: DAY },
  chatPerMinute: {
    kind: "token bucket",
    rate: CHATS_PER_MINUTE,
    period: MINUTE,
    capacity: CHATS_PER_MINUTE,
  },
});
