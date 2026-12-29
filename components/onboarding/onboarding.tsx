"use client";

import { useOrganization } from "@clerk/nextjs";
import type { ReactNode } from "react";
import { Notice, WorkspaceGate } from "@/components/workspace/workspace-gate";
import { OnboardingForm } from "./onboarding-form";

export function Onboarding({ fallback }: { fallback: ReactNode }) {
  const { isLoaded, organization } = useOrganization();
  if (!isLoaded) return fallback;
  return (
    <WorkspaceGate
      fallback={fallback}
      onboarding={({ orgId, isAdmin }) =>
        isAdmin ? (
          <OnboardingForm
            key={orgId}
            suggestedName={
              organization?.id === orgId ? organization.name : ""
            }
          />
        ) : (
          <Notice title="Ask your admin to finish setup">
            <p>
              {organization?.name ?? "This organization"} isn&apos;t set up yet,
              and only an admin can do it. This page opens the dashboard as
              soon as they&apos;re done.
            </p>
          </Notice>
        )
      }
    />
  );
}
