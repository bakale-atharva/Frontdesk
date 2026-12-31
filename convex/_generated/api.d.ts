/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as agent from "../agent.js";
import type * as ai_instructions from "../ai/instructions.js";
import type * as ai_models from "../ai/models.js";
import type * as availability from "../availability.js";
import type * as billing from "../billing.js";
import type * as bookings from "../bookings.js";
import type * as brand from "../brand.js";
import type * as businesses from "../businesses.js";
import type * as chat from "../chat.js";
import type * as http from "../http.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_availability from "../lib/availability.js";
import type * as lib_billing from "../lib/billing.js";
import type * as lib_bookings from "../lib/bookings.js";
import type * as lib_brand from "../lib/brand.js";
import type * as lib_categories from "../lib/categories.js";
import type * as lib_chats from "../lib/chats.js";
import type * as lib_constants from "../lib/constants.js";
import type * as lib_errors from "../lib/errors.js";
import type * as lib_limits from "../lib/limits.js";
import type * as lib_locale from "../lib/locale.js";
import type * as lib_page from "../lib/page.js";
import type * as lib_rules from "../lib/rules.js";
import type * as lib_slug from "../lib/slug.js";
import type * as portal from "../portal.js";
import type * as services from "../services.js";
import type * as team from "../team.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  agent: typeof agent;
  "ai/instructions": typeof ai_instructions;
  "ai/models": typeof ai_models;
  availability: typeof availability;
  billing: typeof billing;
  bookings: typeof bookings;
  brand: typeof brand;
  businesses: typeof businesses;
  chat: typeof chat;
  http: typeof http;
  "lib/auth": typeof lib_auth;
  "lib/availability": typeof lib_availability;
  "lib/billing": typeof lib_billing;
  "lib/bookings": typeof lib_bookings;
  "lib/brand": typeof lib_brand;
  "lib/categories": typeof lib_categories;
  "lib/chats": typeof lib_chats;
  "lib/constants": typeof lib_constants;
  "lib/errors": typeof lib_errors;
  "lib/limits": typeof lib_limits;
  "lib/locale": typeof lib_locale;
  "lib/page": typeof lib_page;
  "lib/rules": typeof lib_rules;
  "lib/slug": typeof lib_slug;
  portal: typeof portal;
  services: typeof services;
  team: typeof team;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  agent: import("@convex-dev/agent/_generated/component.js").ComponentApi<"agent">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
};
