import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { BookingWindow } from "@/components/booking-window";
import { LiveDay } from "@/components/marketing/live-day";
import { buttonVariants } from "@/components/ui/button";
import { CATEGORIES, CATEGORY_PRESETS } from "@/convex/lib/categories";
import { DEFAULT_RULES } from "@/convex/lib/rules";
import { cn } from "@/lib/utils";

export default function Home() {
  return (
    <main className="flex-1 overflow-x-clip">
      <Hero />
      <Wording />
      <Rules />
      <Setup />
    </main>
  );
}

function SetUpLink({ className }: { className?: string }) {
  return (
    <Link
      href="/dashboard"
      className={cn(buttonVariants({ size: "lg" }), "group self-start", className)}
    >
      Set up your business
      <ArrowRight
        aria-hidden
        className="transition-transform group-hover:translate-x-0.5"
      />
    </Link>
  );
}

function Hero() {
  return (
    <section className="mx-auto w-full max-w-7xl px-4 pt-16 sm:px-8 lg:pt-28">
      <div className="mb-14 grid gap-8 lg:mb-20 lg:grid-cols-[1.5fr_1fr] lg:items-end lg:gap-20">
        <h1 className="text-5xl leading-[1.02] font-semibold tracking-tighter text-balance sm:text-7xl">
          Booking that speaks your trade
        </h1>
        <div className="flex flex-col gap-8">
          <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
            Barbers take appointments. Consultants take meetings. Frontdesk
            starts with the right words, services and look for your business.
          </p>
          <SetUpLink />
        </div>
      </div>
      <LiveDay />
    </section>
  );
}

function Wording() {
  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-28 sm:px-8 lg:py-44">
      <div className="reveal mb-14 grid gap-6 lg:mb-20 lg:grid-cols-[1.5fr_1fr] lg:items-end lg:gap-20">
        <h2 className="text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
          Same schedule underneath, your words on top
        </h2>
        <p className="leading-relaxed text-pretty text-muted-foreground">
          Each kind of business starts with its own vocabulary. Rename any of it
          in settings, and it changes everywhere.
        </p>
      </div>
      <ul className="border-t border-border-strong">
        {CATEGORIES.map((category) => {
          const { label, terms } = CATEGORY_PRESETS[category];
          return (
            <li
              key={category}
              className="reveal flex flex-col gap-2 border-b py-7 lg:py-8 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8"
            >
              <p className="text-2xl tracking-tight text-muted-foreground sm:text-3xl">
                Your{" "}
                <span className="font-semibold text-foreground">
                  {terms.booking.toLowerCase()}
                </span>{" "}
                with your{" "}
                <span className="font-semibold text-primary">
                  {terms.staff.toLowerCase()}
                </span>
              </p>
              <p className="shrink-0 text-sm text-muted-foreground">{label}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Rules() {
  return (
    <section className="border-y bg-card">
      <div className="mx-auto grid w-full max-w-7xl gap-14 px-4 py-28 sm:px-8 lg:grid-cols-[1fr_1.5fr] lg:items-center lg:gap-24 lg:py-44">
        <div className="reveal flex flex-col gap-6">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
            You decide when the desk is open
          </h2>
          <p className="leading-relaxed text-pretty text-muted-foreground">
            Nobody books the slot that starts in five minutes, or one next
            year. These are the starting rules, and each is a single setting.
          </p>
        </div>
        <div className="reveal rounded-3xl border bg-background p-6 sm:p-12">
          <BookingWindow rules={DEFAULT_RULES} />
        </div>
      </div>
    </section>
  );
}

const QUESTIONS = [
  {
    title: "What kind of business is it?",
    text: "Your words, services and look start from the answer.",
  },
  {
    title: "What's it called?",
    text: "You get a web address to share, checked as you type.",
  },
  {
    title: "Where do you work?",
    text: "Sets the timezone and currency for every booking.",
  },
];

function Setup() {
  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-28 sm:px-8 lg:py-44">
      <div className="stage grid gap-14 rounded-3xl px-5 py-12 sm:p-12 lg:grid-cols-[1fr_1.2fr] lg:gap-20 lg:p-20">
        <div className="flex flex-col gap-8">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
            Three questions and you&apos;re set up
          </h2>
          <SetUpLink className="bg-white text-stage hover:bg-white/90 focus-visible:ring-white/60" />
        </div>
        <ol className="flex flex-col gap-4">
          {QUESTIONS.map(({ title, text }, index) => (
            <li
              key={title}
              className="flex gap-6 rounded-2xl bg-card p-6 text-card-foreground sm:p-8"
            >
              <span
                aria-hidden
                className="text-2xl font-semibold text-primary tabular-nums"
              >
                {index + 1}
              </span>
              <div>
                <h3 className="text-lg font-semibold tracking-tight">
                  {title}
                </h3>
                <p className="mt-2 leading-relaxed text-pretty text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
