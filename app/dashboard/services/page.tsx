import type { Metadata } from "next";
import { ServicesManager } from "@/components/dashboard/services";

export const metadata: Metadata = { title: "Services" };

// The dashboard layout holds pages back until the session and business load.
export const instant = false;

export default function ServicesPage() {
  return <ServicesManager />;
}
