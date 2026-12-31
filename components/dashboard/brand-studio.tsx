"use client";

import { useMutation, useQuery } from "convex/react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { BrandPreview } from "@/components/dashboard/brand-preview";
import { AdminNotice } from "@/components/dashboard/section";
import { SharePage } from "@/components/dashboard/share-page";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspace } from "@/components/workspace/workspace-gate";
import { api } from "@/convex/_generated/api";
import type { Content } from "@/convex/lib/brand";
import type { Theme } from "@/convex/lib/categories";
import {
  COLOR_PATTERN,
  EMPTY_CONTENT,
  IMAGE_LIMITS,
  MAX_ABOUT_LENGTH,
  MAX_ADDRESS_LENGTH,
  MAX_EMAIL_LENGTH,
  MAX_PHONE_LENGTH,
  MAX_TAGLINE_LENGTH,
} from "@/convex/lib/constants";
import {
  IMAGE_FIELDS,
  IMAGE_TYPES,
  THEME_OPTIONS,
  THEME_PRESETS,
} from "@/lib/constants";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";

/** A picked file, null to remove the image, undefined to keep it. */
type ImageChange = { file: File; url: string } | null | undefined;

export function BrandStudio() {
  const { business, isAdmin } = useWorkspace();
  const page = useQuery(api.brand.page);
  const save = useMutation(api.brand.save);
  const savedContent = business.content ?? EMPTY_CONTENT;
  const [theme, setTheme] = useState(business.theme);
  const [content, setContent] = useState(savedContent);
  const [images, setImages] = useState<{
    logo?: ImageChange;
    cover?: ImageChange;
  }>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validColors =
    COLOR_PATTERN.test(theme.brand) && COLOR_PATTERN.test(theme.accent);
  const dirty =
    !same(theme, business.theme) ||
    !same(content, savedContent) ||
    images.logo !== undefined ||
    images.cover !== undefined;

  function setImage(kind: "logo" | "cover", change: ImageChange) {
    const previous = images[kind];
    if (previous) URL.revokeObjectURL(previous.url);
    setImages({ ...images, [kind]: change });
  }

  function pickImage(kind: "logo" | "cover", file: File) {
    const { label, maxMb } = IMAGE_LIMITS[kind];
    if (file.size > maxMb * 1024 * 1024) {
      setError(`${label} can be up to ${maxMb} MB.`);
      return;
    }
    setError(null);
    setImage(kind, { file, url: URL.createObjectURL(file) });
  }

  function discard() {
    for (const change of [images.logo, images.cover]) {
      if (change) URL.revokeObjectURL(change.url);
    }
    setTheme(business.theme);
    setContent(savedContent);
    setImages({});
    setError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving || !dirty) return;
    if (!validColors) {
      setError("Enter colors like #1f6feb.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const [logo, cover] = await Promise.all(
        [images.logo, images.cover].map((change) =>
          change ? change.file.arrayBuffer() : change,
        ),
      );
      await save({ theme, content, logo, cover });
      setImages({});
      toast.success(
        business.published ? "Your page is updated" : "Brand saved",
      );
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex max-w-2xl flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Brand</h1>
        <p className="leading-relaxed text-pretty text-muted-foreground">
          How your booking page looks and what it says. Customers see changes
          when you save.
        </p>
      </header>

      {!isAdmin && <AdminNotice />}

      <div className="grid items-start gap-8 lg:gap-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <form onSubmit={handleSubmit} className="min-w-0">
          <fieldset
            disabled={!isAdmin || saving}
            className="flex min-w-0 flex-col gap-10 rounded-3xl border bg-card p-6 sm:p-8"
          >
            <ThemeFields theme={theme} onChange={setTheme} />
            <section className="flex flex-col gap-6 border-t pt-8">
              <h2 className="text-lg font-semibold tracking-tight">Images</h2>
              {IMAGE_FIELDS.map(({ kind, label, hint }) => (
                <ImageField
                  key={kind}
                  id={`brand-${kind}`}
                  label={label}
                  hint={hint}
                  filled={
                    images[kind] === undefined
                      ? Boolean(
                          kind === "logo" ? business.logoId : business.coverId,
                        )
                      : images[kind] !== null
                  }
                  onPick={(file) => pickImage(kind, file)}
                  onRemove={() =>
                    setImage(
                      kind,
                      (kind === "logo" ? business.logoId : business.coverId)
                        ? null
                        : undefined,
                    )
                  }
                />
              ))}
            </section>
            <ContentFields content={content} onChange={setContent} />
            {isAdmin && (
              <div className="sticky bottom-0 -mx-6 -mb-6 flex flex-col gap-3 rounded-b-3xl border-t bg-card px-6 py-5 sm:-mx-8 sm:-mb-8 sm:px-8">
                {error && <FieldError>{error}</FieldError>}
                <div className="flex flex-wrap gap-3">
                  <Button type="submit" disabled={!dirty || saving}>
                    {saving ? "Saving…" : "Save changes"}
                  </Button>
                  {dirty && (
                    <Button type="button" variant="outline" onClick={discard}>
                      Discard
                    </Button>
                  )}
                </div>
              </div>
            )}
          </fieldset>
        </form>
        {page === undefined ? (
          <Skeleton className="h-160 w-full rounded-3xl" />
        ) : (
          <BrandPreview
            page={{
              ...page,
              business: {
                ...page.business,
                // Half-typed colors wait until they are complete.
                theme: validColors ? theme : business.theme,
                content,
              },
              logoUrl: shownUrl(images.logo, page.logoUrl),
              coverUrl: shownUrl(images.cover, page.coverUrl),
            }}
          />
        )}
      </div>
      <SharePage />
    </div>
  );
}

function same<T extends Theme | Content>(a: T, b: T): boolean {
  const keys = Object.keys(a) as (keyof T)[];
  return keys.every((key) => a[key] === b[key]);
}

function shownUrl(change: ImageChange, saved: string | null) {
  return change === undefined ? saved : (change?.url ?? null);
}

function ThemeFields({
  theme,
  onChange,
}: {
  theme: Theme;
  onChange: (theme: Theme) => void;
}) {
  return (
    <section className="flex flex-col gap-7">
      <h2 className="text-lg font-semibold tracking-tight">Look</h2>
      <div role="group" aria-label="Start from" className="flex flex-wrap gap-2">
        {THEME_PRESETS.map((preset) => (
          <Button
            key={preset.name}
            type="button"
            variant="outline"
            aria-pressed={same(theme, preset.theme)}
            onClick={() => onChange(preset.theme)}
            className="aria-pressed:border-foreground"
          >
            <span aria-hidden className="flex -space-x-1.5">
              {[preset.theme.brand, preset.theme.accent].map((color) => (
                <span
                  key={color}
                  className="size-4 rounded-full border border-border-strong"
                  style={{ background: color }}
                />
              ))}
            </span>
            {preset.name}
          </Button>
        ))}
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <ColorField
          id="brand-color"
          label="Main color"
          hint="Header and buttons"
          value={theme.brand}
          onChange={(brand) => onChange({ ...theme, brand })}
        />
        <ColorField
          id="accent-color"
          label="Second color"
          hint="Highlights"
          value={theme.accent}
          onChange={(accent) => onChange({ ...theme, accent })}
        />
      </div>
      <p className="-mt-2 text-sm text-pretty text-muted-foreground">
        Text on your colors switches between dark and white by itself, so it
        stays readable.
      </p>
      <Options
        label="Background"
        options={THEME_OPTIONS.mode}
        value={theme.mode}
        onChange={(mode) => onChange({ ...theme, mode })}
      />
      <Options
        label="Font"
        options={THEME_OPTIONS.font}
        value={theme.font}
        onChange={(font) => onChange({ ...theme, font })}
      />
      <Options
        label="Corners"
        options={THEME_OPTIONS.radius}
        value={theme.radius}
        onChange={(radius) => onChange({ ...theme, radius })}
      />
    </section>
  );
}

function Options<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2.5">
      <p aria-hidden className="text-sm font-medium">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <Button
            key={option.value}
            type="button"
            variant={option.value === value ? "default" : "outline"}
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

function ColorField({
  id,
  label,
  hint,
  value,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const valid = COLOR_PATTERN.test(value);
  return (
    <Field data-invalid={!valid}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex gap-2">
        <input
          type="color"
          aria-label={`Pick ${label.toLowerCase()}`}
          value={valid ? value : "#000000"}
          onChange={(event) => onChange(event.target.value)}
          className="size-12 shrink-0 cursor-pointer rounded-xl border border-input bg-transparent p-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
        />
        <Input
          id={id}
          value={value}
          spellCheck={false}
          maxLength={7}
          aria-invalid={!valid}
          className="font-mono"
          onChange={(event) => onChange(event.target.value.trim())}
        />
      </div>
      <FieldDescription>
        {valid ? hint : "Use # and six letters or digits, like #1f6feb."}
      </FieldDescription>
    </Field>
  );
}

function ImageField({
  id,
  label,
  hint,
  filled,
  onPick,
  onRemove,
}: {
  id: string;
  label: string;
  hint: string;
  filled: boolean;
  onPick: (file: File) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0 flex-1 basis-52">
        <p className="font-medium">{label}</p>
        <p className="mt-0.5 text-sm text-pretty text-muted-foreground">
          {hint}
        </p>
      </div>
      <div className="flex gap-2">
        {/* The real input covers the button, so it keeps its own behavior. */}
        <div
          className={cn(
            "relative rounded-full has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
            "has-disabled:opacity-50",
          )}
        >
          <span className="flex h-10 items-center rounded-full border bg-card px-5 text-sm font-medium">
            {filled ? "Replace" : "Upload"}
          </span>
          <input
            id={id}
            type="file"
            accept={IMAGE_TYPES}
            aria-label={`${filled ? "Replace" : "Upload"} ${label.toLowerCase()}`}
            className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
            onChange={(event) => {
              const file = event.target.files?.[0];
              // Lets the same file be picked again after removing it.
              event.target.value = "";
              if (file) onPick(file);
            }}
          />
        </div>
        {filled && (
          <Button
            type="button"
            variant="ghost"
            aria-label={`Remove ${label.toLowerCase()}`}
            onClick={onRemove}
          >
            Remove
          </Button>
        )}
      </div>
    </div>
  );
}

function ContentFields({
  content,
  onChange,
}: {
  content: Content;
  onChange: (content: Content) => void;
}) {
  return (
    <section className="flex flex-col gap-6 border-t pt-8">
      <h2 className="text-lg font-semibold tracking-tight">Words</h2>
      <Field>
        <FieldLabel htmlFor="brand-tagline">Tagline</FieldLabel>
        <Input
          id="brand-tagline"
          maxLength={MAX_TAGLINE_LENGTH}
          value={content.tagline}
          onChange={(event) =>
            onChange({ ...content, tagline: event.target.value })
          }
        />
        <FieldDescription>One line under your name.</FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="brand-about">About</FieldLabel>
        <Textarea
          id="brand-about"
          rows={5}
          maxLength={MAX_ABOUT_LENGTH}
          value={content.about}
          onChange={(event) =>
            onChange({ ...content, about: event.target.value })
          }
        />
      </Field>
      <div className="grid gap-6 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="brand-phone">Phone</FieldLabel>
          <Input
            id="brand-phone"
            type="tel"
            maxLength={MAX_PHONE_LENGTH}
            value={content.phone}
            onChange={(event) =>
              onChange({ ...content, phone: event.target.value })
            }
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="brand-email">Email</FieldLabel>
          <Input
            id="brand-email"
            type="email"
            maxLength={MAX_EMAIL_LENGTH}
            value={content.email}
            onChange={(event) =>
              onChange({ ...content, email: event.target.value })
            }
          />
        </Field>
      </div>
      <Field>
        <FieldLabel htmlFor="brand-address">Address</FieldLabel>
        <Textarea
          id="brand-address"
          rows={2}
          maxLength={MAX_ADDRESS_LENGTH}
          value={content.address}
          onChange={(event) =>
            onChange({ ...content, address: event.target.value })
          }
        />
        <FieldDescription>
          Contact details are public. Leave out anything you don&apos;t want
          shown.
        </FieldDescription>
      </Field>
    </section>
  );
}
