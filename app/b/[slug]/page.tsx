import { fetchQuery, preloadedQueryResult, preloadQuery } from "convex/nextjs";
import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { PortalPage } from "@/components/portal/portal-page";
import { api } from "@/convex/_generated/api";

// Waits for the business, so an unknown address is a real 404.
export const instant = false;

export async function generateMetadata({
  params,
}: PageProps<"/b/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  await io();
  const page = await fetchQuery(api.portal.page, { slug });
  if (page === null) return { title: "Page not found" };
  const { name, terms, content } = page.business;
  return {
    title: { absolute: `Book with ${name}` },
    description:
      content.tagline ||
      `See free times and book your ${terms.booking.toLowerCase()} with ${name}.`,
    openGraph: page.coverUrl ? { images: [page.coverUrl] } : undefined,
  };
}

async function hasChat(slug: string): Promise<boolean> {
  const args = { slug, token: "", now: Date.now() };
  return (await fetchQuery(api.chat.state, args)) !== null;
}

export default async function Page({ params }: PageProps<"/b/[slug]">) {
  const { slug } = await params;
  await io();
  const [preloaded, chat] = await Promise.all([
    preloadQuery(api.portal.page, { slug }),
    hasChat(slug),
  ]);
  if (preloadedQueryResult(preloaded) === null) notFound();
  return <PortalPage preloaded={preloaded} hasChat={chat} />;
}
