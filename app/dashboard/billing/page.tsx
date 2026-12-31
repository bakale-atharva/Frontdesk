import type { Metadata } from "next";
import { Billing } from "@/components/dashboard/billing";

export const metadata: Metadata = { title: "Billing" };

// The dashboard layout holds pages back until the session and business load.
export const instant = false;

export default function BillingPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Billing</h1>
      <Billing />
    </>
  );
}
