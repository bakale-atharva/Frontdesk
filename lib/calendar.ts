const stamp = (ms: number) =>
  new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");

const escapeText = (value: string) =>
  value
    .replace(/([\\;,])/g, "\\$1")
    .replace(/\r?\n/g, "\\n");

/** One event in the iCalendar format that calendar apps open. */
export function calendarEvent(event: {
  title: string;
  description: string;
  startsAt: number;
  endsAt: number;
}): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Frontdesk//Booking//EN",
    "BEGIN:VEVENT",
    `UID:${crypto.randomUUID()}`,
    `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(event.startsAt)}`,
    `DTEND:${stamp(event.endsAt)}`,
    `SUMMARY:${escapeText(event.title)}`,
    `DESCRIPTION:${escapeText(event.description)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
