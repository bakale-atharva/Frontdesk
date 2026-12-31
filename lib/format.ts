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

const dateFormatters = new Map<string, Intl.DateTimeFormat>();

function dateFormatter(timeZone: string, options: Intl.DateTimeFormatOptions) {
  const key = `${timeZone}:${JSON.stringify(options)}`;
  const cached = dateFormatters.get(key);
  if (cached) return cached;
  const formatter = new Intl.DateTimeFormat("en-US", { timeZone, ...options });
  dateFormatters.set(key, formatter);
  return formatter;
}

export function formatDateOnlyInZone(ms: number, timeZone: string): string {
  return dateFormatter(timeZone, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(ms));
}

export function formatClockInZone(ms: number, timeZone: string): string {
  return dateFormatter(timeZone, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(ms));
}

export function formatDateTimeInZone(ms: number, timeZone: string): string {
  return dateFormatter(timeZone, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(ms));
}

/** "Dec 30, 2026 · 9:00 AM – 5:00 PM", or both dates when it spans days. */
export function formatDateTimeRange(
  startsAt: number,
  endsAt: number,
  timeZone: string,
): string {
  const startDate = formatDateOnlyInZone(startsAt, timeZone);
  const endDate = formatDateOnlyInZone(endsAt, timeZone);
  if (startDate === endDate) {
    return `${startDate} · ${formatClockInZone(startsAt, timeZone)} – ${formatClockInZone(endsAt, timeZone)}`;
  }
  return `${formatDateTimeInZone(startsAt, timeZone)} – ${formatDateTimeInZone(endsAt, timeZone)}`;
}
