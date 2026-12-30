import { HOUR, RateLimiter } from "@convex-dev/rate-limiter";
import { components } from "../_generated/api";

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
});
