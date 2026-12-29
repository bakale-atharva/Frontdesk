import { Logo } from "@/components/logo";
import { DAY_START } from "@/components/marketing/example-days";
import { ScheduleBoard } from "@/components/schedule-board";

const EXAMPLE = [
  { id: "a", staff: 0, startMin: 540, durationMin: 60, title: "Check-up" },
  { id: "b", staff: 1, startMin: 570, durationMin: 90, title: "Skin fade" },
  { id: "c", staff: 0, startMin: 660, durationMin: 60, title: "Intro call" },
  { id: "d", staff: 1, startMin: 720, durationMin: 60, title: "Blow-dry", fresh: true },
  { id: "e", staff: 0, startMin: 780, durationMin: 60, title: "Workshop" },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid flex-1 lg:grid-cols-2">
      <div className="flex flex-col px-4 py-6 sm:px-8 sm:py-7">
        <Logo />
        <main className="flex flex-1 items-center justify-center py-10">
          {children}
        </main>
      </div>
      <div className="stage relative hidden flex-col justify-between gap-12 overflow-hidden p-12 xl:p-16 lg:flex">
        <p className="max-w-[14ch] text-5xl leading-tight font-semibold tracking-tight text-balance">
          Your day, filling itself in
        </p>
        <div
          aria-hidden
          className="rounded-3xl bg-card p-8 text-card-foreground shadow-2xl shadow-black/25"
        >
          <ScheduleBoard
            staff={["Ada", "Marcus"]}
            bookings={EXAMPLE}
            startMin={DAY_START}
            endMin={14 * 60}
          />
        </div>
      </div>
    </div>
  );
}
