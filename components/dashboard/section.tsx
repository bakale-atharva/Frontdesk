"use client";

import type { ReactNode } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function AdminNotice() {
  return (
    <Alert>
      <AlertDescription>
        You can view these settings. Only an admin can change them.
      </AlertDescription>
    </Alert>
  );
}

export function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-8 rounded-3xl border bg-card px-5 py-8 sm:p-10 lg:grid-cols-[1fr_1.8fr] lg:gap-16">
      <div className="flex flex-col gap-2.5">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <p className="text-sm leading-relaxed text-pretty text-muted-foreground">
          {description}
        </p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
