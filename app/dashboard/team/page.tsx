import type { Metadata } from "next";
import { TeamManager } from "@/components/dashboard/team";

export const metadata: Metadata = { title: "Team" };

// The dashboard layout holds pages back until the session and business load.
export const instant = false;

export default function TeamPage() {
  return <TeamManager />;
}
