import type { Metadata } from "next";
import { ManageBooking } from "@/components/portal/manage-booking";

export const instant = false;

// The address is the customer's key, so keep it out of search and referrers.
export const metadata: Metadata = {
  title: { absolute: "Your booking" },
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function Page({
  params,
}: PageProps<"/b/[slug]/booking/[token]">) {
  const { slug, token } = await params;
  return <ManageBooking slug={slug} token={token} />;
}
