import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { RequireSession } from "@/components/workspace/require-session";
import { WorkspaceGate } from "@/components/workspace/workspace-gate";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s | Frontdesk" },
};

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <RequireSession>
        <WorkspaceGate fallback={<DashboardSkeleton />}>
          <DashboardShell>{children}</DashboardShell>
        </WorkspaceGate>
      </RequireSession>
    </Suspense>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex min-h-svh flex-1">
      <div className="hidden w-64 border-r bg-sidebar md:block" />
      <div className="flex flex-1 flex-col gap-8 px-4 py-6 sm:p-8 lg:gap-10 lg:p-12">
        <Skeleton className="h-[28.5rem] w-full rounded-3xl" />
        <Skeleton className="h-56 w-full rounded-3xl" />
      </div>
    </div>
  );
}
