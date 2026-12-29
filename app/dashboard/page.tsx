import { Overview } from "@/components/dashboard/overview";

// The dashboard layout holds pages back until the session and business load.
export const instant = false;

export default function DashboardPage() {
  return <Overview />;
}
