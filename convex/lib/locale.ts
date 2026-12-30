import { CURRENCIES } from "./constants";

export function isCurrency(value: string): boolean {
  return CURRENCIES.includes(value);
}

/** Accepts IANA names only, so fixed offsets like "+05:30" are refused. */
export function isTimeZone(value: string): boolean {
  if (value !== "UTC" && !/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)+$/.test(value)) {
    return false;
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
