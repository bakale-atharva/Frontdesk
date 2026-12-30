import { Logo } from "@/components/logo";
import { ScheduleBoard } from "@/components/schedule-board";
import { EXAMPLE_SCHEDULE } from "@/lib/constants";
import { DAY_START } from "@/lib/example-days";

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
            bookings={EXAMPLE_SCHEDULE}
            startMin={DAY_START}
            endMin={14 * 60}
          />
        </div>
      </div>
    </div>
  );
}
