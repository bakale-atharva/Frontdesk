"use client";

import { useUIMessages } from "@convex-dev/agent/react";
import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { DetailsForm } from "@/components/portal/details-form";
import type { Page } from "@/components/portal/portal-page";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import { MAX_CHAT_TEXT_LENGTH, MINUTE_MS } from "@/convex/lib/constants";
import { forgetChatToken } from "@/lib/chat-token";
import {
  CHAT_EXAMPLES,
  CHAT_LOW_MESSAGES,
  CHAT_PAGE_SIZE,
  CHAT_PROBLEMS,
} from "@/lib/constants";
import { errorMessage } from "@/lib/errors";
import {
  formatClockInZone,
  formatLongDateInZone,
  formatMinutes,
  priceLabel,
} from "@/lib/format";
import { cn } from "@/lib/utils";

type Chat = NonNullable<FunctionReturnType<typeof api.chat.state>>;

export function BookingChat({
  page,
  chat,
  token,
}: {
  page: Page;
  chat: Chat;
  token: string;
}) {
  const { business } = page;
  const send = useMutation(api.chat.send);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();
  const noticeId = useId();
  const busy = sending || chat.replying;

  async function submit(message: string) {
    if (busy || message.trim() === "") return;
    setSending(true);
    setError(null);
    try {
      await send({ slug: business.slug, token, text: message });
      setText("");
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold tracking-tight">
          Ask for a time that suits you
        </h2>
        <p id={noticeId} className="text-sm text-pretty text-muted-foreground">
          An AI assistant answers, and outside AI services may keep what you
          write. Please don&apos;t type private or health details. Your name and
          contact details go in a separate form.
        </p>
      </div>

      {chat.threadId === null ? (
        <div className="flex flex-wrap gap-2">
          {CHAT_EXAMPLES.map((example) => (
            <Button
              key={example}
              type="button"
              variant="outline"
              className="h-auto min-h-9 max-w-full py-2 text-left whitespace-normal"
              disabled={busy}
              onClick={() => submit(example)}
            >
              {example}
            </Button>
          ))}
        </div>
      ) : (
        <Messages
          token={token}
          threadId={chat.threadId}
          replying={chat.replying}
        />
      )}

      {chat.problem && !chat.replying && (
        <p role="alert">{CHAT_PROBLEMS[chat.problem]}</p>
      )}

      {chat.offer && (
        <Offer
          // Another offer is another booking, with its own link.
          key={`${chat.offer.serviceId}:${chat.offer.staffId}:${chat.offer.startsAt}`}
          page={page}
          offer={chat.offer}
          token={token}
        />
      )}

      {chat.messagesLeft === 0 ? (
        !chat.replying && (
          <p>
            This chat has reached its limit. You can still book with “Pick a
            time”.
          </p>
        )
      ) : (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void submit(text);
          }}
        >
          <label htmlFor={inputId} className="sr-only">
            Message
          </label>
          <div className="flex items-stretch gap-2">
            <Textarea
              id={inputId}
              rows={1}
              aria-describedby={noticeId}
              placeholder="Your message"
              className="max-h-40 min-h-12 resize-none"
              maxLength={MAX_CHAT_TEXT_LENGTH}
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  void submit(text);
                }
              }}
            />
            <Button
              type="submit"
              size="lg"
              className="h-auto"
              disabled={busy || text.trim() === ""}
            >
              Send
            </Button>
          </div>
          {error && <FieldError>{error}</FieldError>}
          {chat.messagesLeft <= CHAT_LOW_MESSAGES && (
            <p className="text-sm text-muted-foreground">
              {chat.messagesLeft === 1
                ? "1 message left"
                : `${chat.messagesLeft} messages left`}
            </p>
          )}
        </form>
      )}
    </div>
  );
}

function Messages({
  token,
  threadId,
  replying,
}: {
  token: string;
  threadId: string;
  replying: boolean;
}) {
  const { results, status, loadMore } = useUIMessages(
    api.chat.messages,
    { token, threadId },
    { initialNumItems: CHAT_PAGE_SIZE, stream: true },
  );
  const list = useRef<HTMLDivElement>(null);
  const last = results.at(-1);
  const waiting = replying && (last?.role !== "assistant" || last.text === "");
  const checking = last?.parts.at(-1)?.type === "tool-findTimes";

  // Follow the reply as it's written.
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [last?.key, last?.text, waiting]);

  return (
    <div
      ref={list}
      role="log"
      aria-label="Chat"
      aria-busy={replying}
      tabIndex={0}
      className="flex max-h-[min(28rem,60dvh)] flex-col gap-3 overflow-y-auto rounded-(--radius) outline-none focus-visible:ring-3 focus-visible:ring-ring"
    >
      {status === "CanLoadMore" && (
        <Button
          type="button"
          variant="outline"
          className="shrink-0 self-center"
          onClick={() => loadMore(CHAT_PAGE_SIZE)}
        >
          Show earlier messages
        </Button>
      )}
      {results.map(
        (message) =>
          message.text.trim() !== "" && (
            <p
              key={message.key}
              className={cn(
                "max-w-[85%] rounded-[min(var(--radius),1.25rem)] px-4 py-2.5 leading-relaxed break-words whitespace-pre-line",
                message.role === "user"
                  ? "self-end bg-primary text-primary-foreground"
                  : "self-start bg-muted",
              )}
            >
              <span className="sr-only">
                {message.role === "user" ? "You: " : "Assistant: "}
              </span>
              {/* Models are asked for plain text, but some still add bold. */}
              {message.text.trim().replaceAll("**", "")}
            </p>
          ),
      )}
      {waiting && (
        <p className="self-start px-1 py-2.5 text-muted-foreground motion-safe:animate-pulse">
          {checking ? "Checking free times…" : "Writing a reply…"}
        </p>
      )}
    </div>
  );
}

/** What the agent suggests. Only this form can turn it into a booking. */
function Offer({
  page,
  offer,
  token,
}: {
  page: Page;
  offer: NonNullable<Chat["offer"]>;
  token: string;
}) {
  const { slug, timezone, currency, terms } = page.business;
  const { serviceId, staffId, startsAt, endsAt } = offer;
  const book = useMutation(api.chat.book);
  const dismiss = useMutation(api.chat.dismiss);
  const heading = useRef<HTMLHeadingElement>(null);
  const minutes = (endsAt - startsAt) / MINUTE_MS;

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "nearest" });
  }, []);

  return (
    <section
      aria-labelledby="offer-heading"
      className="flex flex-col gap-6 rounded-[min(var(--radius),1.375rem)] border border-border-strong p-4 @2xl:p-6"
    >
      <div className="flex flex-col gap-1.5">
        <h3
          id="offer-heading"
          ref={heading}
          tabIndex={-1}
          className="scroll-mt-6 text-lg font-semibold tracking-tight break-words outline-none"
        >
          {offer.serviceName}
        </h3>
        <p>
          {formatLongDateInZone(startsAt, timezone)} at{" "}
          {formatClockInZone(startsAt, timezone)}
        </p>
        <p className="text-muted-foreground">
          {offer.staffName
            ? `With ${offer.staffName}`
            : "With anyone available"}
          , {formatMinutes(minutes)}, {priceLabel(offer.priceMinor, currency)}
        </p>
      </div>
      <DetailsForm
        id="offer"
        slug={slug}
        taken={!offer.free}
        bookingWord={terms.booking}
        onBook={async (details) => {
          await book({
            ...details,
            slug,
            chatToken: token,
            serviceId,
            staffId,
            startsAt,
          });
          forgetChatToken(slug);
          return null;
        }}
        onPickAnother={() => void dismiss({ token })}
      />
      {offer.free && (
        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={() => void dismiss({ token })}
        >
          Not this one
        </Button>
      )}
    </section>
  );
}
