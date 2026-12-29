"use client";

import { OrganizationList, useAuth } from "@clerk/nextjs";
import { useConvexAuth, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { redirect } from "next/navigation";
import { createContext, use, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";

type Current = NonNullable<FunctionReturnType<typeof api.businesses.current>>;
type Business = NonNullable<Current["business"]>;
type Workspace = { business: Business; isAdmin: boolean };

const WorkspaceContext = createContext<Workspace | null>(null);

export function useWorkspace(): Workspace {
  const workspace = use(WorkspaceContext);
  if (workspace === null) {
    throw new Error("useWorkspace must be used inside a dashboard page.");
  }
  return workspace;
}

/**
 * Loads the active organization for display and routing only. Access is
 * decided in Convex by `requireBusiness`, never here.
 */
export function WorkspaceGate({
  children,
  onboarding,
  fallback,
}: {
  /** Shown once the organization has a business. Omitted while onboarding. */
  children?: ReactNode;
  onboarding?: (current: { orgId: string; isAdmin: boolean }) => ReactNode;
  fallback: ReactNode;
}) {
  const { isSignedIn } = useAuth();
  const { isLoading, isAuthenticated } = useConvexAuth();
  const current = useQuery(
    api.businesses.current,
    isAuthenticated ? {} : "skip",
  );

  if (!isLoading && !isAuthenticated && isSignedIn) {
    return (
      <Notice title="We couldn't confirm your session">
        <p>Reload the page. If it keeps happening, sign out and back in.</p>
        <Button onClick={() => window.location.reload()}>Reload</Button>
      </Notice>
    );
  }
  if (current === undefined) return fallback;
  if (current === null) {
    return (
      <Notice title="Choose an organization">
        <OrganizationList
          hidePersonal
          afterSelectOrganizationUrl="/dashboard"
          afterCreateOrganizationUrl="/onboarding"
        />
      </Notice>
    );
  }

  const isAdmin = current.role === "admin";
  if (current.business === null) {
    if (!onboarding) redirect("/onboarding");
    return onboarding({ orgId: current.orgId, isAdmin });
  }
  if (onboarding) redirect("/dashboard");
  return (
    // The key drops unsaved form state when the organization changes.
    <WorkspaceContext
      key={current.business._id}
      value={{ business: current.business, isAdmin }}
    >
      {children}
    </WorkspaceContext>
  );
}

export function Notice({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-start justify-center gap-4 px-5 py-16 text-muted-foreground">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">
        {title}
      </h1>
      {children}
    </div>
  );
}
