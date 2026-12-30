import type { Metadata } from "next";
import { AvailabilityManager } from "@/components/dashboard/availability";

export const metadata: Metadata = { title: "Availability" };

// The dashboard layout holds pages back until the session and business load.
export const instant = false;

export default function AvailabilityPage() {
  return <AvailabilityManager />;
}
