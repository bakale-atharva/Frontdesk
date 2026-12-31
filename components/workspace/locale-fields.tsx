"use client";

import { useMemo } from "react";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { CURRENCIES } from "@/convex/lib/constants";

export function LocaleFields({
  timezone,
  currency,
  onTimezoneChange,
  onCurrencyChange,
  disabled,
}: {
  timezone: string;
  currency: string;
  onTimezoneChange: (timezone: string) => void;
  onCurrencyChange: (currency: string) => void;
  disabled?: boolean;
}) {
  const zones = useMemo(
    () =>
      [
        ...new Set([timezone, "UTC", ...Intl.supportedValuesOf("timeZone")]),
      ].sort(),
    [timezone],
  );
  const currencyName = useMemo(
    () => new Intl.DisplayNames(["en"], { type: "currency" }),
    [],
  );
  return (
    <>
      <Field>
        <FieldLabel htmlFor="timezone">Timezone</FieldLabel>
        <NativeSelect
          id="timezone"
          className="w-full"
          value={timezone}
          disabled={disabled}
          onChange={(event) => onTimezoneChange(event.target.value)}
        >
          {zones.map((zone) => (
            <NativeSelectOption key={zone} value={zone}>
              {zone.replaceAll("_", " ")}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldDescription>
          Your opening hours and bookings use this timezone.
        </FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="currency">Currency</FieldLabel>
        <NativeSelect
          id="currency"
          className="w-full"
          value={currency}
          disabled={disabled}
          onChange={(event) => onCurrencyChange(event.target.value)}
        >
          {CURRENCIES.map((code) => (
            <NativeSelectOption key={code} value={code}>
              {code} ({currencyName.of(code)})
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
    </>
  );
}
