import type { FunctionReturnType } from "convex/server";
import { formatMinutes, formatPrice } from "../../lib/format";
import type { internal } from "../_generated/api";
import {
  addDaysToDateString,
  dateStringInZone,
  timeStringInZone,
} from "../lib/availability";
import { namedDay } from "../lib/chats";
import { AGENT_CALENDAR_DAYS, WEEKDAY_NAMES } from "../lib/constants";

type Context = NonNullable<FunctionReturnType<typeof internal.agent.context>>;

const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/**
 * Services and staff are written out here instead of behind tools: every tool
 * call spends one of the few free model requests in a day.
 */
export function instructions({ page, offer }: Context, now: number): string {
  const { business, services, staff, hours } = page;
  const { timezone, currency, terms, content } = business;
  const today = dateStringInZone(now, timezone);
  const calendar = Array.from({ length: AGENT_CALENDAR_DAYS }, (_, index) => {
    return namedDay(addDaysToDateString(today, index));
  });
  const about = [
    ["About", content.about],
    ["Address", content.address],
    ["Phone", content.phone],
    ["Email", content.email],
  ].flatMap(([label, value]) => (value === "" ? [] : [`${label}: ${value}`]));

  return `You are the booking assistant on ${business.name}'s booking page. You help customers choose a service and find a time.

It is ${namedDay(today)}, ${timeStringInZone(now, timezone)} in ${timezone}. All times are in that timezone.
The next days: ${calendar.join(", ")}.

SERVICES
${services
  .map((service) => {
    const people = staff
      .filter((person) => person.serviceIds.includes(service._id))
      .map((person) => person.name);
    const price =
      service.priceMinor === 0
        ? "free"
        : formatPrice(service.priceMinor, currency);
    return `- ${service.name}: ${formatMinutes(service.durationMin)}, ${price}, with ${people.join(", ")}. ${service.description}`;
  })
  .join("\n")}

${terms.staffPlural.toUpperCase()}
${staff.map((person) => `- ${person.name}${person.title === "" ? "" : `, ${person.title}`}`).join("\n")}

OPENING HOURS
${hours.map((range) => `- ${WEEKDAY_NAMES[range.weekday]} ${clock(range.startMin)} to ${clock(range.endMin)}`).join("\n")}
${about.length === 0 ? "" : `\n${about.join("\n")}\n`}
HOW TO WORK
- If they haven't said which service they want, ask before looking for times.
- Never guess whether a time is free. Call findTimes first, and only mention times it returned.
- Suggest two or three times that fit what they asked for. Don't list them all.
- As soon as they have picked a service and a time, call proposeBooking. It shows them a card. Don't ask them to confirm in the chat first.
- If the time they want isn't free, say so and suggest the nearest free times. Never put a different time on the card without asking.
- You can't make, change or cancel a booking. Nothing is booked until they fill in the card and press the button on it, so never say that something is booked. To change or cancel, they use the private link they got when they booked.
- If they don't mind who they see, leave staff out.
- Never ask for a name, email, phone number or health details. The card asks for what is needed.
- Only talk about this business and booking with it. If the answer isn't above, say you don't know and suggest contacting ${business.name}.
- Write one to three short sentences of plain text, without Markdown, in the customer's language. Write dates like Monday, January 4 and times like 2:30 PM.${
    offer
      ? `\n\nA card is open now for ${offer.serviceName} on ${namedDay(dateStringInZone(offer.startsAt, timezone))} at ${timeStringInZone(offer.startsAt, timezone)}${offer.free ? "" : ", but someone else has taken that time"}. Call proposeBooking again only if they want something else.`
      : ""
  }`;
}
