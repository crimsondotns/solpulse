import { useEffect, useState } from "react";
import type { PaperSnapshot } from "@/swap/paper5m";
import { fill, useI18n } from "./i18n";

/** What `pnpm paper` is doing right now, with one line saying how much to trust it. */
export function usePaper() {
  const { t, lang } = useI18n();
  // null while the first answer is pending
  const [data, setData] = useState<PaperSnapshot | "offline" | null>(null);

  useEffect(() => {
    const load = () =>
      void fetch("/api/paper5m")
        .then((res) =>
          res.ok
            ? (res.json() as Promise<PaperSnapshot>)
            : Promise.reject(new Error(res.statusText)),
        )
        // A deployed build can answer this path with a web page, so check what came back.
        .then((body) => setData(body.progress ? body : "offline"))
        .catch(() => setData("offline"));
    load();
    const timer = window.setInterval(load, 5_000);
    return () => window.clearInterval(timer);
  }, []);

  const live = data && data !== "offline" ? data : null;
  const when = (seconds: number) =>
    new Date(seconds * 1000).toLocaleString(lang === "th" ? "th-TH" : "en-GB", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  const recording = live !== null && live.now - live.lastSnapshot <= 180;
  const reading = live !== null && recording && live.barAt > 0 && live.now - live.barAt <= 900;
  let state = data === null ? t.bot.loading : t.bot.offline;
  if (live) {
    state = !recording
      ? fill(t.bot.stale, { time: when(live.lastSnapshot) })
      : live.barAt === 0
        ? t.bot.starting
        : !reading
          ? fill(t.bot.stuck, { time: when(live.barAt) })
          : live.chartsDown
            ? t.bot.chartsDown
            : fill(t.bot.watching, {
                ready: live.ready,
                coins: live.coins,
                time: when(live.barAt),
              });
  }
  return { live, recording, reading, state };
}
