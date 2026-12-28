// The lines of a coin's open orders on its chart: where it was bought and where it will be sold.
import * as rule from "../../swap/rule.js";
import { formatPct } from "./format";

export interface Line {
  kind: "entry" | "stop" | "target" | "wait" | "ready";
  price: number;
  label: string;
  /** Too far away to make room for: the candles would be squashed. */
  far: boolean;
}

const FAR = 0.4; // of the price now

/** The bot's orders and the user's own are sold by the same rule, which also waits for the RSI. */
export function orderLines(entries: number[], now: number): Line[] {
  return entries.flatMap((entry) =>
    (
      [
        ["entry", "Entry", 0],
        ["stop", `SL ${formatPct(rule.STOP_PCT, 0)}`, rule.STOP_PCT],
        ["target", `TP ${formatPct(rule.SELL_MIN_PCT, 0)}`, rule.SELL_MIN_PCT],
      ] as const
    ).map(([kind, label, pct]) => {
      const price = entry * (1 + pct / 100);
      return { kind, label, price, far: Math.abs(price / now - 1) > FAR };
    }),
  );
}
