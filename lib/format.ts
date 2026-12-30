/** Whole days, hours or minutes: 1440 → "1 day", 90 → "90 minutes". */
export function formatMinutes(minutes: number): string {
  if (minutes === 0) return "None";
  const [amount, unit] =
    minutes % 1440 === 0
      ? [minutes / 1440, "day"]
      : minutes % 60 === 0
        ? [minutes / 60, "hour"]
        : [minutes, "minute"];
  return `${amount} ${unit}${amount === 1 ? "" : "s"}`;
}

/** Minutes after midnight on a 24-hour clock: 630 → "10:30". */
export function formatTime(minutes: number): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function currencyDigits(currency: string): number {
  try {
    return (
      new Intl.NumberFormat("en", { style: "currency", currency })
        .resolvedOptions().maximumFractionDigits ?? 2
    );
  } catch {
    return 2;
  }
}

/** Whole minor units to local currency: 4500 USD → "$45.00". */
export function formatPrice(priceMinor: number, currency: string): string {
  const digits = currencyDigits(currency);
  return new Intl.NumberFormat("en", { style: "currency", currency }).format(
    priceMinor / 10 ** digits,
  );
}

/** For a price input: 4500 USD → "45.00". */
export function minorToMajorInput(priceMinor: number, currency: string): string {
  const digits = currencyDigits(currency);
  const value = priceMinor / 10 ** digits;
  return digits === 0 ? String(Math.round(value)) : value.toFixed(digits);
}

/** Parses a price input in major units. Returns null when it isn't a number. */
export function majorInputToMinor(
  value: string,
  currency: string,
): number | null {
  const text = value.trim();
  if (text === "" || !/^\d+(\.\d+)?$/.test(text)) return null;
  const number = Number(text);
  if (!Number.isFinite(number)) return null;
  return Math.round(number * 10 ** currencyDigits(currency));
}
