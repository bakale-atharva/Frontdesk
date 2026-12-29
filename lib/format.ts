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
