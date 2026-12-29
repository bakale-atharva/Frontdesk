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
      <header className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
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
      <main className="flex w-full flex-1 flex-col px-4 pb-4">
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
    <div aria-busy="true" aria-label="Loading" className="grid flex-1 gap-6 lg:grid-cols-[1.2fr_1fr]"
    >
      <div className="flex w-full max-w-2xl flex-col gap-6 py-6 lg:justify-self-center lg:px-6 lg:py-16">
        <Skeleton className="h-12 w-full max-w-md" />
        <Skeleton className="h-72 w-full" />
      </div>
      <Skeleton className="hidden rounded-3xl lg:block" />
    </div>
  );
}
