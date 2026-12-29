import type { CSSProperties } from "react";
import type { SampleService, Terms, Theme } from "@/convex/lib/categories";
import { readableText } from "@/lib/color";
import { formatTime } from "@/lib/format";

const RADIUS: Record<Theme["radius"], string> = {
  none: "0px",
  soft: "10px",
  round: "22px",
};

const FONT: Record<Theme["font"], string> = {
  sans: "var(--font-geist-sans)",
  serif: "Georgia, 'Times New Roman', serif",
  rounded: "ui-rounded, 'Arial Rounded MT Bold', var(--font-geist-sans)",
};

export type PreviewTime = { startMin: number; taken: boolean };

/** Shown where the preview is only a picture. */
const EXAMPLE_TIMES: PreviewTime[] = [
  { startMin: 570, taken: false },
  { startMin: 600, taken: true },
  { startMin: 630, taken: false },
  { startMin: 660, taken: false },
  { startMin: 690, taken: true },
  { startMin: 720, taken: false },
];

type Interaction = {
  service: number;
  time: number | null;
  times: PreviewTime[];
  message: string | null;
  onService: (index: number) => void;
  onTime: (startMin: number) => void;
  onBook: () => void;
};

/**
 * A customer's view of a business, in that business's own theme. Without
 * `interaction` it is a picture: hidden from the keyboard and screen readers.
 */
export function BookingPagePreview({
  name,
  terms,
  theme,
  services,
  interaction,
}: {
  name: string;
  terms: Terms;
  theme: Theme;
  services: SampleService[];
  interaction?: Interaction;
}) {
  const dark = theme.mode === "dark";
  const radius = RADIUS[theme.radius];
  const line = dark ? "rgb(255 255 255 / 0.18)" : "rgb(0 0 0 / 0.13)";
  const service = interaction?.service ?? 0;
  const time = interaction ? interaction.time : 630;
  const brand: CSSProperties = {
    background: theme.brand,
    color: readableText(theme.brand),
  };

  return (
    <div
      inert={!interaction}
      aria-hidden={!interaction || undefined}
      className="flex w-full min-w-0 flex-col gap-7 p-6 text-left shadow-2xl shadow-black/25 sm:p-8"
      style={{
        background: dark ? "#171614" : "#ffffff",
        color: dark ? "#f4f2ee" : "#1b1b1b",
        borderRadius: `min(${radius}, 22px)`,
        fontFamily: FONT[theme.font],
      }}
    >
      <div>
        <p className="text-2xl font-semibold break-words">{name}</p>
        <p className="mt-1.5 text-sm opacity-75">
          Any {terms.staff.toLowerCase()}
        </p>
      </div>
      <div role="group" aria-label="Service" className="flex flex-col">
        {services.map((option, index) => (
          <button
            key={option.name}
            type="button"
            aria-pressed={index === service}
            onClick={() => interaction?.onService(index)}
            className="flex min-h-14 cursor-pointer items-center gap-4 border-t text-left outline-current focus-visible:outline-2"
            style={{ borderColor: line }}
          >
            <span
              aria-hidden
              className="size-3 shrink-0 rounded-full border transition-colors"
              style={{
                borderColor: index === service ? theme.brand : line,
                background: index === service ? theme.brand : "transparent",
              }}
            />
            <span className="flex-1 font-medium">{option.name}</span>
            <span className="text-sm tabular-nums opacity-75">
              {option.durationMin} min
            </span>
          </button>
        ))}
      </div>
      <div
        role="group"
        aria-label="Start time"
        className="grid grid-cols-3 gap-2.5"
      >
        {(interaction?.times ?? EXAMPLE_TIMES).map(({ startMin, taken }) => {
          const picked = startMin === time;
          const label = formatTime(startMin);
          return (
            <button
              key={startMin}
              type="button"
              disabled={taken}
              aria-pressed={picked}
              aria-label={taken ? `${label}, taken` : undefined}
              onClick={() => interaction?.onTime(startMin)}
              className="h-11 cursor-pointer border text-sm font-medium tabular-nums outline-offset-2 outline-current transition-colors focus-visible:outline-2 disabled:cursor-not-allowed disabled:line-through disabled:opacity-45"
              style={{
                borderRadius: radius,
                borderColor: picked ? theme.brand : line,
                background: picked ? theme.accent : "transparent",
                color: picked ? readableText(theme.accent) : undefined,
              }}
            >
              {label}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        disabled={time === null}
        onClick={interaction?.onBook}
        className="min-h-13 cursor-pointer px-5 py-3 text-sm font-semibold outline-offset-2 outline-current transition-opacity focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-60"
        style={{ ...brand, borderRadius: radius }}
      >
        {time === null
          ? "Pick a time"
          : `Book ${services[service].name} at ${formatTime(time)}`}
      </button>
      {interaction && (
        <p aria-live="polite" className="-mt-3 -mb-2 min-h-5 text-sm opacity-85">
          {interaction.message}
        </p>
      )}
    </div>
  );
}
