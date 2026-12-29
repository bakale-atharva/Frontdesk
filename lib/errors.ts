import { ConvexError } from "convex/values";

/** The message of an expected Convex failure, or a generic one. */
export function errorMessage(error: unknown): string {
  if (error instanceof ConvexError) {
    const data: unknown = error.data;
    if (typeof data === "object" && data !== null && "message" in data) {
      return String(data.message);
    }
  }
  return "Something went wrong. Please try again.";
}
