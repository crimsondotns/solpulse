import { useEffect, useState } from "react";
import type { Surge } from "@/swap/surge";

/** Unusual volume of the last 15 minutes by coin, from the paper trader. Empty when it is not running. */
export function useSurges(): Record<string, Surge> {
  const [surges, setSurges] = useState<Record<string, Surge>>({});
  useEffect(() => {
    const load = () =>
      void fetch("/api/paper5m")
        .then((res) => res.json() as Promise<{ surges?: Record<string, Surge> }>)
        .then((body) => setSurges(body.surges ?? {}))
        .catch(() => setSurges({}));
    load();
    const timer = window.setInterval(load, 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return surges;
}
