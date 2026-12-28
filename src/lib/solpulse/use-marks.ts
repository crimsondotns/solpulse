import { useEffect, useState } from "react";
import type { PaperSnapshot, Trade } from "@/swap/paper5m";

export type Marks = {
  surges: PaperSnapshot["surges"];
  checks: PaperSnapshot["wide"]["checks"];
  held: Trade[]; // what the rule holds now, in the main test and on the other chains
};

const NONE: Marks = { surges: {}, checks: {}, held: [] };

/**
 * What the paper trader says about each coin: unusual volume in the last 15 minutes, and how many of
 * the rule's conditions its last bar met, and what it holds. Empty when it is not running.
 */
export function useMarks(): Marks {
  const [marks, setMarks] = useState(NONE);
  useEffect(() => {
    const load = () =>
      void fetch("/api/paper5m")
        .then((res) => res.json() as Promise<Partial<PaperSnapshot>>)
        .then((body) =>
          setMarks({
            surges: body.surges ?? {},
            checks: body.wide?.checks ?? {},
            held: [...(body.trades ?? []), ...(body.wide?.trades ?? [])].filter(
              (trade) => trade.grp === "RULE" && trade.status === "open",
            ),
          }),
        )
        .catch(() => setMarks(NONE));
    load();
    const timer = window.setInterval(load, 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return marks;
}
