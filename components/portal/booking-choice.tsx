"use client";

import { useQuery } from "convex/react";
import { useState } from "react";
import { BookingChat } from "@/components/portal/booking-chat";
import { BookingFlow } from "@/components/portal/booking-flow";
import type { Page } from "@/components/portal/portal-page";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { useClock } from "@/hooks/use-clock";
import { loadChatToken } from "@/lib/chat-token";

/** Choose from the lists, or ask the booking agent where the plan has it. */
export function BookingChoice({
  page,
  hasChat,
}: {
  page: Page;
  /** What the server saw, so the choice doesn't pop in after loading. */
  hasChat: boolean;
}) {
  const { slug } = page.business;
  const now = useClock();
  const [token] = useState(() => loadChatToken(slug));
  const [shown, setShown] = useState<"lists" | "chat">("lists");
  const chat = useQuery(api.chat.state, { slug, token, now });
  // The plan can end while the page is open.
  const available = chat === undefined ? hasChat : chat !== null;
  if (!available) return <BookingFlow page={page} />;

  const options = [
    { value: "lists", label: "Pick a time" },
    { value: "chat", label: "Book by chat" },
  ] as const;
  return (
    <div className="flex flex-col gap-7">
      <div
        role="group"
        aria-label="How to book"
        className="grid grid-cols-2 gap-2 @2xl:flex"
      >
        {options.map((option) => (
          <Button
            key={option.value}
            type="button"
            variant={shown === option.value ? "default" : "outline"}
            aria-pressed={shown === option.value}
            onClick={() => setShown(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </div>
      {/* Both stay in place, so switching keeps what was chosen or typed. */}
      <div hidden={shown !== "lists"}>
        <BookingFlow page={page} />
      </div>
      <div hidden={shown !== "chat"}>
        {chat && <BookingChat page={page} chat={chat} token={token} />}
      </div>
    </div>
  );
}
