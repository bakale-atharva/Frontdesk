import type { Metadata } from "next";
import { BrandStudio } from "@/components/dashboard/brand-studio";

export const metadata: Metadata = { title: "Brand" };

// The dashboard layout holds pages back until the session and business load.
export const instant = false;

export default function BrandPage() {
  return <BrandStudio />;
}
