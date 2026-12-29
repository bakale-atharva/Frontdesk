import { OrganizationSwitcher, UserButton } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { Onboarding } from "@/components/onboarding/onboarding";
import { Skeleton } from "@/components/ui/skeleton";
import { RequireSession } from "@/components/workspace/require-session";

export const metadata: Metadata = { title: "Set up your business" };

export default function OnboardingPage() {
  return (
    <>
      <header className="flex h-16 items-center justify-between gap-4 px-5">
        <Logo />
        <Suspense>
          <div className="flex items-center gap-3">
            <OrganizationSwitcher
              hidePersonal
              afterSelectOrganizationUrl="/dashboard"
              afterCreateOrganizationUrl="/onboarding"
            />
            <UserButton />
          </div>
        </Suspense>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-5 py-8 sm:py-14">
        <Suspense fallback={<OnboardingSkeleton />}>
          <RequireSession>
            <Onboarding fallback={<OnboardingSkeleton />} />
          </RequireSession>
        </Suspense>
      </main>
    </>
  );
}

function OnboardingSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-6">
      <Skeleton className="h-9 w-72 max-w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
