import type { Metadata } from "next";
import { Schedule } from "@/components/dashboard/schedule";

export const metadata: Metadata = { title: "Schedule" };

// The dashboard layout holds pages back until the session and business load.
export const instant = false;

export default function SchedulePage() {
  return <Schedule />;
}
