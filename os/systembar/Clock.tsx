"use client";
import { useEffect, useState } from "react";

const fmt = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Updates once a minute, aligned to the minute boundary (no per-second timer). */
export function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    const align = setTimeout(() => {
      setNow(new Date());
      interval = setInterval(() => setNow(new Date()), 60_000);
    }, 60_000 - (Date.now() % 60_000));
    return () => {
      clearTimeout(align);
      clearInterval(interval);
    };
  }, []);
  return (
    <time dateTime={now.toISOString()} className="tabular whitespace-nowrap text-ui text-fg" data-testid="clock">
      {fmt.format(now).replace(",", "")}
    </time>
  );
}
