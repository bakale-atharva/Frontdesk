import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { TradePreview } from "@/components/marketing/trade-preview";
import { buttonVariants } from "@/components/ui/button";
import { CATEGORIES, CATEGORY_PRESETS } from "@/convex/lib/categories";
import { DEFAULT_RULES } from "@/convex/lib/rules";
import { formatMinutes } from "@/lib/format";

export default function Home() {
  return (
    <main className="flex-1">
      <Hero />
      <Wording />
      <Rules />
    </main>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden
        className="hour-rulings pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 mask-b-from-60% mask-l-from-60% lg:block"
      />
      <div className="relative mx-auto grid w-full max-w-6xl gap-12 px-5 pt-14 pb-20 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:gap-16 lg:pt-20 lg:pb-28">
        <div className="flex flex-col items-start gap-6">
          <h1 className="max-w-[12ch] text-5xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl">
            Booking that speaks your trade
          </h1>
          <p className="max-w-[44ch] text-lg leading-relaxed text-pretty text-muted-foreground">
            Barbers take appointments. Consultants take meetings. Pick your
            kind of business and Frontdesk starts with the right words,
            services and look. Then change anything you like.
          </p>
          <SetUpLink />
        </div>
        <TradePreview />
      </div>
    </section>
  );
}

function SetUpLink() {
  return (
    <Link
      href="/dashboard"
      className={buttonVariants({ size: "lg", className: "group self-start" })}
    >
      Set up your business
      <ArrowRight
        aria-hidden
        className="transition-transform group-hover:translate-x-0.5"
      />
    </Link>
  );
}

function Wording() {
  return (
    <section className="border-y bg-card">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-20 sm:px-6 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <div className="flex flex-col gap-4">
          <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            One system, your vocabulary
          </h2>
          <p className="max-w-[40ch] leading-relaxed text-pretty text-muted-foreground">
            Every business runs on the same schedule underneath. What changes is
            what you call things, and you can rename all of it in settings.
          </p>
        </div>
        <table className="w-full text-left">
          <thead className="text-sm text-muted-foreground">
            <tr className="border-b border-border-strong">
              <th scope="col" className="py-3 pr-4 font-medium">
                Business
              </th>
              <th scope="col" className="py-3 pr-4 font-medium">
                Your people
              </th>
              <th scope="col" className="py-3 font-medium">
                A visit
              </th>
            </tr>
          </thead>
          <tbody>
            {CATEGORIES.map((category) => {
              const { label, terms } = CATEGORY_PRESETS[category];
              return (
                <tr key={category} className="border-b last:border-b-0">
                  <th scope="row" className="py-4 pr-4 font-medium">
                    {label}
                  </th>
                  <td className="py-4 pr-4 text-muted-foreground">
                    {terms.staffPlural}
                  </td>
                  <td className="py-4 text-muted-foreground">
                    {terms.booking}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const RULES = [
  {
    value: formatMinutes(DEFAULT_RULES.minNoticeMin),
    text: "of notice before a visit, so nobody books the slot starting now.",
  },
  {
    value: `${DEFAULT_RULES.maxAdvanceDays} days`,
    text: "ahead is as far as customers can book.",
  },
  {
    value: formatMinutes(DEFAULT_RULES.slotStepMin),
    text: "between the start times customers can pick.",
  },
];

function Rules() {
  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-5 py-20 sm:px-6">
      <div className="flex flex-col gap-4">
        <h2 className="max-w-[20ch] text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          You decide when the desk is open
        </h2>
        <p className="max-w-[52ch] leading-relaxed text-pretty text-muted-foreground">
          These are the starting rules. Each one is a single setting.
        </p>
      </div>
      <ul className="grid gap-4 md:grid-cols-3">
        {RULES.map(({ value, text }) => (
          <li
            key={value}
            className="flex flex-col gap-2 rounded-2xl border bg-card p-6"
          >
            <span className="text-3xl font-semibold tracking-tight">
              {value}
            </span>
            <span className="leading-relaxed text-muted-foreground">
              {text}
            </span>
          </li>
        ))}
      </ul>
      <SetUpLink />
    </section>
  );
}
