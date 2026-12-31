import type { Category } from "@/convex/lib/categories";

/** [person, start in minutes after midnight, index into sampleServices] */
type Entry = [staff: number, startMin: number, service: number];

export const DAY_START = 9 * 60;
export const DAY_END = 15 * 60;

/** Invented businesses for the landing page, one per category. */
export const EXAMPLE_DAYS: Record<
  Category,
  { name: string; staff: string[]; booked: Entry[]; arriving: Entry[] }
> = {
  salon: {
    name: "Maison Odile",
    staff: ["Inès", "Tomas", "Priya"],
    booked: [[0, 540, 0], [1, 600, 1], [2, 570, 2]],
    arriving: [[0, 660, 2], [2, 690, 0], [1, 780, 0]],
  },
  barbershop: {
    name: "Fade Theory",
    staff: ["Marcus", "Eli", "Dev"],
    booked: [[0, 540, 1], [1, 570, 0], [2, 600, 1], [0, 600, 2]],
    arriving: [[1, 630, 1], [0, 690, 0], [2, 720, 1]],
  },
  dentist: {
    name: "Bright Smile",
    staff: ["Dr. Okafor", "Dr. Lind", "Hana"],
    booked: [[0, 540, 2], [1, 570, 1], [2, 630, 0]],
    arriving: [[0, 630, 1], [1, 660, 2], [2, 750, 0]],
  },
  tech_support: {
    name: "Plugged In",
    staff: ["Noor", "Jonas", "Wei"],
    booked: [[0, 540, 0], [1, 570, 2], [2, 600, 1]],
    arriving: [[0, 630, 1], [2, 690, 0], [1, 720, 0]],
  },
  consultancy: {
    name: "Hartwell & Co",
    staff: ["Ada", "Ruben", "Leila"],
    booked: [[0, 540, 1], [1, 600, 2], [2, 570, 0]],
    arriving: [[2, 630, 1], [0, 660, 0], [0, 780, 1]],
  },
  other: {
    name: "Studio Nine",
    staff: ["Kai", "Rosa", "Sam"],
    booked: [[0, 540, 1], [1, 570, 0], [2, 600, 1]],
    arriving: [[0, 630, 0], [1, 660, 1], [2, 720, 0]],
  },
};
