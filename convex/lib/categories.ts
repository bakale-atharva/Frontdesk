import type { Infer } from "convex/values";
import { v } from "convex/values";

/**
 * Presets only seed a new business's starting values. Nothing in the booking
 * code may branch on category: after onboarding, a business is its own data.
 */
export const categoryValidator = v.union(
  v.literal("salon"),
  v.literal("barbershop"),
  v.literal("dentist"),
  v.literal("tech_support"),
  v.literal("consultancy"),
  v.literal("other"),
);

export const termsValidator = v.object({
  staff: v.string(),
  staffPlural: v.string(),
  booking: v.string(),
  bookingPlural: v.string(),
});

export const themeValidator = v.object({
  brand: v.string(),
  accent: v.string(),
  font: v.union(v.literal("sans"), v.literal("serif"), v.literal("rounded")),
  radius: v.union(v.literal("none"), v.literal("soft"), v.literal("round")),
  mode: v.union(v.literal("light"), v.literal("dark")),
});

export type Category = Infer<typeof categoryValidator>;
export type Terms = Infer<typeof termsValidator>;
export type Theme = Infer<typeof themeValidator>;

export type SampleService = {
  name: string;
  durationMin: number;
  bufferMin: number;
};

export type CategoryPreset = {
  label: string;
  description: string;
  terms: Terms;
  theme: Theme;
  sampleServices: SampleService[];
};

export const CATEGORY_PRESETS: Record<Category, CategoryPreset> = {
  salon: {
    label: "Salon",
    description: "Hair, nails and beauty",
    terms: {
      staff: "Stylist",
      staffPlural: "Stylists",
      booking: "Appointment",
      bookingPlural: "Appointments",
    },
    theme: {
      brand: "#9d2f5f",
      accent: "#f6dfe8",
      font: "serif",
      radius: "round",
      mode: "light",
    },
    sampleServices: [
      { name: "Cut and finish", durationMin: 60, bufferMin: 10 },
      { name: "Full color", durationMin: 120, bufferMin: 15 },
      { name: "Blow-dry", durationMin: 45, bufferMin: 5 },
    ],
  },
  barbershop: {
    label: "Barbershop",
    description: "Cuts, fades and shaves",
    terms: {
      staff: "Barber",
      staffPlural: "Barbers",
      booking: "Appointment",
      bookingPlural: "Appointments",
    },
    theme: {
      brand: "#e0a526",
      accent: "#2b2a28",
      font: "sans",
      radius: "none",
      mode: "dark",
    },
    sampleServices: [
      { name: "Haircut", durationMin: 30, bufferMin: 5 },
      { name: "Skin fade", durationMin: 45, bufferMin: 5 },
      { name: "Beard trim", durationMin: 20, bufferMin: 5 },
    ],
  },
  dentist: {
    label: "Dentist",
    description: "Check-ups and treatments",
    terms: {
      staff: "Clinician",
      staffPlural: "Clinicians",
      booking: "Appointment",
      bookingPlural: "Appointments",
    },
    theme: {
      brand: "#0b6e8a",
      accent: "#dcf1f5",
      font: "rounded",
      radius: "soft",
      mode: "light",
    },
    sampleServices: [
      { name: "Check-up", durationMin: 30, bufferMin: 10 },
      { name: "Cleaning", durationMin: 45, bufferMin: 10 },
      { name: "Filling", durationMin: 60, bufferMin: 15 },
    ],
  },
  tech_support: {
    label: "Tech support",
    description: "Repairs and remote help",
    terms: {
      staff: "Technician",
      staffPlural: "Technicians",
      booking: "Session",
      bookingPlural: "Sessions",
    },
    theme: {
      brand: "#3f51d9",
      accent: "#e3e7fd",
      font: "sans",
      radius: "soft",
      mode: "light",
    },
    sampleServices: [
      { name: "Remote help", durationMin: 30, bufferMin: 0 },
      { name: "Device check", durationMin: 45, bufferMin: 10 },
      { name: "On-site visit", durationMin: 90, bufferMin: 30 },
    ],
  },
  consultancy: {
    label: "Consultancy",
    description: "Advice and client meetings",
    terms: {
      staff: "Consultant",
      staffPlural: "Consultants",
      booking: "Meeting",
      bookingPlural: "Meetings",
    },
    theme: {
      brand: "#23483a",
      accent: "#e2ece6",
      font: "serif",
      radius: "none",
      mode: "light",
    },
    sampleServices: [
      { name: "Intro call", durationMin: 30, bufferMin: 0 },
      { name: "Strategy session", durationMin: 60, bufferMin: 15 },
      { name: "Workshop", durationMin: 180, bufferMin: 30 },
    ],
  },
  other: {
    label: "Something else",
    description: "Start neutral and rename anything",
    terms: {
      staff: "Team member",
      staffPlural: "Team members",
      booking: "Booking",
      bookingPlural: "Bookings",
    },
    theme: {
      brand: "#3b3f46",
      accent: "#e9ebee",
      font: "sans",
      radius: "soft",
      mode: "light",
    },
    sampleServices: [
      { name: "Short visit", durationMin: 30, bufferMin: 5 },
      { name: "Standard visit", durationMin: 60, bufferMin: 10 },
    ],
  },
};

export const CATEGORIES = Object.keys(CATEGORY_PRESETS) as Category[];
