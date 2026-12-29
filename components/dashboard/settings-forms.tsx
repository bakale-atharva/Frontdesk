"use client";

import { useMutation } from "convex/react";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { BookingWindow } from "@/components/booking-window";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { LocaleFields } from "@/components/workspace/locale-fields";
import { SlugField, useSlugStatus } from "@/components/workspace/slug-field";
import { useWorkspace } from "@/components/workspace/workspace-gate";
import { api } from "@/convex/_generated/api";
import type { Terms } from "@/convex/lib/categories";
import { SLOT_STEPS, type BookingRules } from "@/convex/lib/rules";
import { errorMessage } from "@/lib/errors";
import { formatMinutes } from "@/lib/format";

export function SettingsForms() {
  const { isAdmin } = useWorkspace();
  return (
    <div className="flex flex-col gap-8">
      {!isAdmin && (
        <Alert>
          <AlertDescription>
            You can view these settings. Only an admin can change them.
          </AlertDescription>
        </Alert>
      )}
      <PublishSection />
      <DetailsSection />
      <TermsSection />
      <RulesSection />
    </div>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-8 rounded-3xl border bg-card px-5 py-8 sm:p-10 lg:grid-cols-[1fr_1.8fr] lg:gap-16">
      <div className="flex flex-col gap-2.5">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <p className="text-sm leading-relaxed text-pretty text-muted-foreground">
          {description}
        </p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** Shared submit, saving and error handling for one settings section. */
function SaveForm({
  onSave,
  canSave = true,
  dirty,
  children,
}: {
  onSave: () => Promise<unknown>;
  canSave?: boolean;
  dirty: boolean;
  children: ReactNode;
}) {
  const { isAdmin } = useWorkspace();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving || !dirty || !canSave) return;
    setSaving(true);
    setError(null);
    try {
      await onSave();
      toast.success("Settings saved");
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <FieldGroup>
        {children}
        {error !== null && <FieldError>{error}</FieldError>}
        {isAdmin && (
          <Button
            type="submit"
            className="mt-2 self-start"
            disabled={saving || !dirty || !canSave}
          >
            {saving ? "Saving…" : "Save changes"}
          </Button>
        )}
      </FieldGroup>
    </form>
  );
}

function PublishSection() {
  const { business, isAdmin } = useWorkspace();
  const setPublished = useMutation(api.businesses.setPublished);
  const [saving, setSaving] = useState(false);

  async function handleChange(published: boolean) {
    setSaving(true);
    try {
      await setPublished({ published });
      toast.success(published ? "Page published" : "Page unpublished");
    } catch (cause) {
      toast.error(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Section
      title="Booking page"
      description="Customers can only open your page while it's published."
    >
      <Field orientation="horizontal">
        <Switch
          id="published"
          checked={business.published}
          disabled={!isAdmin || saving}
          onCheckedChange={handleChange}
        />
        <FieldLabel htmlFor="published">
          {business.published ? "Published" : "Not published"}
        </FieldLabel>
      </Field>
    </Section>
  );
}

function DetailsSection() {
  const { business, isAdmin } = useWorkspace();
  const updateDetails = useMutation(api.businesses.updateDetails);
  const [name, setName] = useState(business.name);
  const [slug, setSlug] = useState(business.slug);
  const [timezone, setTimezone] = useState(business.timezone);
  const [currency, setCurrency] = useState(business.currency);
  const checkedStatus = useSlugStatus(slug);
  const slugStatus = slug === business.slug ? "available" : checkedStatus;
  const dirty =
    name !== business.name ||
    slug !== business.slug ||
    timezone !== business.timezone ||
    currency !== business.currency;

  return (
    <Section
      title="Business details"
      description="Your name and web address appear on your booking page."
    >
      <SaveForm
        dirty={dirty}
        canSave={name.trim() !== "" && slugStatus === "available"}
        onSave={() => updateDetails({ name, slug, timezone, currency })}
      >
        <Field>
          <FieldLabel htmlFor="name">Business name</FieldLabel>
          <Input
            id="name"
            value={name}
            maxLength={80}
            disabled={!isAdmin}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <SlugField
          slug={slug}
          status={slugStatus}
          onChange={setSlug}
          disabled={!isAdmin}
          description={
            slug === business.slug
              ? "If you change this, links you've already shared stop working."
              : "Available. Links to your old address will stop working."
          }
        />
        <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2">
          <LocaleFields
            timezone={timezone}
            currency={currency}
            onTimezoneChange={setTimezone}
            onCurrencyChange={setCurrency}
            disabled={!isAdmin}
          />
        </div>
      </SaveForm>
    </Section>
  );
}

const TERM_FIELDS: { key: keyof Terms; label: string }[] = [
  { key: "staff", label: "One person" },
  { key: "staffPlural", label: "Several people" },
  { key: "booking", label: "One visit" },
  { key: "bookingPlural", label: "Several visits" },
];

function TermsSection() {
  const { business, isAdmin } = useWorkspace();
  const updateTerms = useMutation(api.businesses.updateTerms);
  const [terms, setTerms] = useState(business.terms);

  return (
    <Section
      title="Wording"
      description="What you call the people customers book, and the visit itself."
    >
      <SaveForm
        dirty={TERM_FIELDS.some(({ key }) => terms[key] !== business.terms[key])}
        canSave={TERM_FIELDS.every(({ key }) => terms[key].trim() !== "")}
        onSave={() => updateTerms({ terms })}
      >
        <p className="rounded-2xl bg-muted px-6 py-6 text-xl tracking-tight break-words text-muted-foreground">
          Your{" "}
          <span className="font-semibold text-foreground">
            {terms.booking.toLowerCase()}
          </span>{" "}
          with your{" "}
          <span className="font-semibold text-primary">
            {terms.staff.toLowerCase()}
          </span>
        </p>
        <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2">
          {TERM_FIELDS.map(({ key, label }) => (
            <Field key={key}>
              <FieldLabel htmlFor={key}>{label}</FieldLabel>
              <Input
                id={key}
                value={terms[key]}
                maxLength={30}
                disabled={!isAdmin}
                onChange={(event) =>
                  setTerms({ ...terms, [key]: event.target.value })
                }
              />
            </Field>
          ))}
        </div>
      </SaveForm>
    </Section>
  );
}

const HOURS = [0, 60, 120, 240, 720, 1440, 2880, 10080];

const RULE_FIELDS: {
  key: keyof BookingRules;
  label: string;
  description: string;
  options: readonly number[];
  format: (value: number) => string;
}[] = [
  {
    key: "slotStepMin",
    label: "Start times every",
    description: "How far apart the times customers can pick are.",
    options: SLOT_STEPS,
    format: formatMinutes,
  },
  {
    key: "minNoticeMin",
    label: "Minimum notice",
    description: "The shortest time between booking and the visit.",
    options: HOURS,
    format: formatMinutes,
  },
  {
    key: "maxAdvanceDays",
    label: "Book ahead",
    description: "How far into the future customers can book.",
    options: [7, 14, 30, 60, 90, 180, 365],
    format: (days) => `${days} days`,
  },
  {
    key: "changeCutoffMin",
    label: "Cancel or reschedule until",
    description: "How long before the visit customers can still change it.",
    options: HOURS,
    format: (value) =>
      value === 0 ? "The start time" : `${formatMinutes(value)} before`,
  },
];

function RulesSection() {
  const { business, isAdmin } = useWorkspace();
  const updateRules = useMutation(api.businesses.updateRules);
  const [rules, setRules] = useState(business.rules);

  return (
    <Section
      title="Booking rules"
      description="Limits that apply to every booking customers make."
    >
      <SaveForm
        dirty={RULE_FIELDS.some(({ key }) => rules[key] !== business.rules[key])}
        onSave={() => updateRules({ rules })}
      >
        <div className="mb-4">
          <BookingWindow rules={rules} />
        </div>
        <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2">
          {RULE_FIELDS.map(({ key, label, description, options, format }) => (
            <Field key={key}>
              <FieldLabel htmlFor={key}>{label}</FieldLabel>
              <NativeSelect
                id={key}
                className="w-full"
                value={rules[key]}
                disabled={!isAdmin}
                onChange={(event) =>
                  setRules({ ...rules, [key]: Number(event.target.value) })
                }
              >
                {[...new Set([...options, business.rules[key]])]
                  .sort((a, b) => a - b)
                  .map((value) => (
                    <NativeSelectOption key={value} value={value}>
                      {format(value)}
                    </NativeSelectOption>
                  ))}
              </NativeSelect>
              <FieldDescription>{description}</FieldDescription>
            </Field>
          ))}
        </div>
      </SaveForm>
    </Section>
  );
}
