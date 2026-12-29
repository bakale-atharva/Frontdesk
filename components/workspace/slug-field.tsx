"use client";

import { useQuery } from "convex/react";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api } from "@/convex/_generated/api";
import { SLUG_MAX, slugProblem } from "@/convex/lib/slug";
import { useDebounced } from "@/hooks/use-debounced";

const PROBLEMS = {
  invalid: "Use 3 to 40 lowercase letters, numbers and single hyphens.",
  reserved: "That web address is reserved.",
  taken: "That web address is already taken.",
};

/** Early feedback only: the server checks the address again when saving. */
export function useSlugStatus(slug: string) {
  const debounced = useDebounced(slug);
  const local = slugProblem(slug);
  const remote = useQuery(
    api.businesses.slugStatus,
    slugProblem(debounced) === null ? { slug: debounced } : "skip",
  );
  if (local !== null) return local;
  return debounced === slug && remote !== undefined ? remote : "checking";
}

export function SlugField({
  slug,
  status,
  onChange,
  description,
  disabled,
}: {
  slug: string;
  status: ReturnType<typeof useSlugStatus>;
  onChange: (slug: string) => void;
  description?: string;
  disabled?: boolean;
}) {
  const problem =
    slug !== "" && status !== "available" && status !== "checking"
      ? PROBLEMS[status]
      : null;
  return (
    <Field data-invalid={problem !== null || undefined}>
      <FieldLabel htmlFor="slug">Web address</FieldLabel>
      <div className="flex items-center gap-1.5">
        <span className="font-mono text-sm text-muted-foreground">/b/</span>
        <Input
          id="slug"
          value={slug}
          onChange={(event) => onChange(event.target.value.toLowerCase())}
          maxLength={SLUG_MAX}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          disabled={disabled}
          aria-invalid={problem !== null}
          aria-describedby="slug-status"
          className="font-mono"
        />
      </div>
      <div id="slug-status" aria-live="polite">
        {problem !== null ? (
          <FieldError>{problem}</FieldError>
        ) : (
          <FieldDescription>
            {disabled || slug === ""
              ? description
              : status === "checking"
                ? "Checking…"
                : (description ?? "This address is available.")}
          </FieldDescription>
        )}
      </div>
    </Field>
  );
}
