import { auth } from "@clerk/nextjs/server";
import type { ReactNode } from "react";

/** Sends signed-out visitors to sign in. Render inside `<Suspense>`. */
export async function RequireSession({ children }: { children: ReactNode }) {
  const { isAuthenticated, redirectToSignIn } = await auth();
  if (!isAuthenticated) return redirectToSignIn();
  return children;
}
