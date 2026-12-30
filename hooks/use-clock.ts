import { useEffect, useState } from "react";
import { CLOCK_STEP_MS } from "@/lib/constants";

const roundedNow = () => Math.floor(Date.now() / CLOCK_STEP_MS) * CLOCK_STEP_MS;

/** The current time to the minute, so queries that need it stay cacheable. */
export function useClock(): number {
  const [now, setNow] = useState(roundedNow);
  useEffect(() => {
    const timer = setInterval(() => setNow(roundedNow()), CLOCK_STEP_MS / 4);
    return () => clearInterval(timer);
  }, []);
  return now;
}
