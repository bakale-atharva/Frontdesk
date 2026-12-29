"use client";

import { useMutation } from "convex/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { LocaleFields } from "@/components/workspace/locale-fields";
import { SlugField, useSlugStatus } from "@/components/workspace/slug-field";
import { api } from "@/convex/_generated/api";
import {
  CATEGORIES,
  CATEGORY_PRESETS,
  type Category,
} from "@/convex/lib/categories";
import { slugify } from "@/convex/lib/slug";
import { errorMessage } from "@/lib/errors";

const TITLES = [
  "What kind of business is it?",
  "What's it called?",
  "Where do you work?",
];

export function OnboardingForm({ suggestedName }: { suggestedName: string }) {
  const create = useMutation(api.businesses.create);
  const [step, setStep] = useState(0);
  const [category, setCategory] = useState<Category | null>(null);
  const [name, setName] = useState(suggestedName);
  // Follows the name until the address is edited by hand.
  const [customSlug, setCustomSlug] = useState<string | null>(null);
  const [timezone, setTimezone] = useState(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  const [currency, setCurrency] = useState("USD");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const slug = customSlug ?? slugify(name);
  const slugStatus = useSlugStatus(slug);

  const heading = useRef<HTMLHeadingElement>(null);
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) firstStep.current = false;
    else heading.current?.focus();
  }, [step]);

  const canContinue = [
    category !== null,
    name.trim() !== "" && slugStatus === "available",
    true,
  ][step];

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canContinue || saving || category === null) return;
    setError(null);
    if (step < TITLES.length - 1) {
      setStep(step + 1);
      return;
    }
    setSaving(true);
    try {
      // The workspace query updates itself, which opens the dashboard.
      await create({ category, name, slug, timezone, currency });
    } catch (cause) {
      setError(errorMessage(cause));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground tabular-nums">
          Step {step + 1} of {TITLES.length}
        </p>
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-3xl font-semibold tracking-tight text-balance outline-none"
        >
          {TITLES[step]}
        </h1>
      </div>

      {step === 0 && (
        <fieldset>
          <legend className="mb-4 text-muted-foreground">
            This sets your starting words, services and look. You can change all
            of it later.
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {CATEGORIES.map((option) => (
              <label
                key={option}
                className="flex cursor-pointer flex-col gap-0.5 rounded-2xl border bg-card px-5 py-4 transition-colors hover:border-border-strong has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
              >
                <input
                  type="radio"
                  name="category"
                  value={option}
                  checked={category === option}
                  onChange={() => setCategory(option)}
                  className="sr-only"
                />
                <span className="font-medium">
                  {CATEGORY_PRESETS[option].label}
                </span>
                <span className="text-sm text-muted-foreground">
                  {CATEGORY_PRESETS[option].description}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {step === 1 && (
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="name">Business name</FieldLabel>
            <Input
              id="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              autoComplete="organization"
            />
          </Field>
          <SlugField
            slug={slug}
            status={slugStatus}
            onChange={setCustomSlug}
          />
        </FieldGroup>
      )}

      {step === 2 && (
        <FieldGroup>
          <LocaleFields
            timezone={timezone}
            currency={currency}
            onTimezoneChange={setTimezone}
            onCurrencyChange={setCurrency}
          />
        </FieldGroup>
      )}

      {error !== null && <FieldError>{error}</FieldError>}

      <div className="flex justify-between gap-3">
        {step > 0 ? (
          <Button
            type="button"
            variant="ghost"
            size="lg"
            disabled={saving}
            onClick={() => {
              setError(null);
              setStep(step - 1);
            }}
          >
            Back
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" size="lg" disabled={!canContinue || saving}>
          {step < TITLES.length - 1
            ? "Continue"
            : saving
              ? "Creating…"
              : "Create business"}
        </Button>
      </div>
    </form>
  );
}
