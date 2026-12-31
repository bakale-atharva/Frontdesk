"use client";

import type { FunctionArgs } from "convex/server";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import {
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_PHONE_LENGTH,
} from "@/convex/lib/constants";
import { createBookingToken } from "@/lib/booking-token";
import { errorMessage } from "@/lib/errors";

/** Contact details for one time, then on to the booking's private page. */
export function DetailsForm({
  id,
  slug,
  taken,
  bookingWord,
  onBook,
  onPickAnother,
}: {
  /** Starts the fields' IDs, as two of these can be on one page. */
  id: string;
  slug: string;
  taken: boolean;
  bookingWord: string;
  onBook: (
    details: Pick<FunctionArgs<typeof api.portal.book>, "customer" | "token">,
  ) => Promise<null>;
  onPickAnother: () => void;
}) {
  const router = useRouter();
  // The same token goes with every retry, so a retry can't book twice.
  const [token] = useState(createBookingToken);
  const [customer, setCustomer] = useState<Doc<"bookings">["customer"]>({
    name: "",
    email: "",
    phone: "",
    note: "",
  });
  const [status, setStatus] = useState<"idle" | "saving" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (status !== "idle") return;
    setStatus("saving");
    setError(null);
    try {
      await onBook({ customer, token });
      setStatus("done");
      router.replace(`/b/${slug}/booking/${token}`);
    } catch (failure) {
      setError(errorMessage(failure));
      setStatus("idle");
    }
  }

  const set = (key: keyof typeof customer) => (value: string) =>
    setCustomer((current) => ({ ...current, [key]: value }));

  // Our own booking takes the slot too, so stop watching once it's sent.
  if (taken && status === "idle") {
    return (
      <div role="alert" className="flex flex-col items-start gap-4">
        <p>That time was just taken. Please pick another one.</p>
        <Button type="button" onClick={onPickAnother}>
          See other times
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit}>
      <FieldGroup className="gap-6">
        <div className="grid gap-6 @2xl:grid-cols-2">
          <Field>
            <FieldLabel htmlFor={`${id}-name`}>Name</FieldLabel>
            <Input
              id={`${id}-name`}
              autoComplete="name"
              required
              maxLength={MAX_NAME_LENGTH}
              value={customer.name}
              onChange={(event) => set("name")(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-email`}>Email</FieldLabel>
            <Input
              id={`${id}-email`}
              type="email"
              autoComplete="email"
              required
              maxLength={MAX_EMAIL_LENGTH}
              value={customer.email}
              onChange={(event) => set("email")(event.target.value)}
            />
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor={`${id}-phone`}>Phone (optional)</FieldLabel>
          <Input
            id={`${id}-phone`}
            type="tel"
            autoComplete="tel"
            maxLength={MAX_PHONE_LENGTH}
            value={customer.phone}
            onChange={(event) => set("phone")(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-note`}>Note (optional)</FieldLabel>
          <Textarea
            id={`${id}-note`}
            maxLength={MAX_NOTE_LENGTH}
            value={customer.note}
            onChange={(event) => set("note")(event.target.value)}
          />
          <FieldDescription>
            Only share what helps them prepare for your visit.
          </FieldDescription>
        </Field>
        {error && <FieldError>{error}</FieldError>}
        <Button
          type="submit"
          size="lg"
          disabled={status !== "idle"}
          className="w-full border-border-strong @2xl:w-auto @2xl:self-start"
        >
          {status === "idle"
            ? `Confirm ${bookingWord.toLowerCase()}`
            : "Confirming…"}
        </Button>
      </FieldGroup>
    </form>
  );
}
