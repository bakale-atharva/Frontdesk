import type { Metadata } from "next";
import { SettingsForms } from "@/components/dashboard/settings-forms";

export const metadata: Metadata = { title: "Settings" };

// The dashboard layout holds pages back until the session and business load.
export const instant = false;

export default function SettingsPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>
      <SettingsForms />
    </>
  );
}
