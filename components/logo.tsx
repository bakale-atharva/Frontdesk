import Link from "next/link";

/** A day's schedule with one slot taken. */
export function LogoMark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <path
        d="M3 3.5h18M3 20.5h18"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.4"
      />
      <rect x="3" y="7.5" width="18" height="9" rx="3" fill="var(--primary)" />
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: "/" | "/dashboard" }) {
  return (
    <Link
      href={href}
      className="flex w-fit items-center gap-2 rounded-md text-base font-semibold tracking-tight text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <LogoMark />
      Frontdesk
    </Link>
  );
}
