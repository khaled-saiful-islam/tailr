import { useEffect, useState } from "react";
import { localTime, type LocalTime } from "./place";

/** The time where the person is, ticking each second; null when the zone is unknown. */
export function useLocalTime(zone: string | null): LocalTime | null {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!zone) return;
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [zone]);
  return zone ? localTime(zone, now) : null;
}
