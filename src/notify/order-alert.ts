import { chainOf } from "../lib/solpulse/chains.js";
import { formatCoin } from "../lib/solpulse/format.js";
import { toThai } from "../lib/solpulse/messages.js";
import type { AlertLang, TradeNews } from "./trade-card.js";

/** One step of a manual paper order. The orders live in the browser, so its page reports them. */
export interface OrderStep {
  tradeId: string;
  kind: "entry" | "recover" | "close";
  mint: string;
  symbol: string;
  entryUsd: number;
  priceUsd: number;
  sizeUsd: number;
  size: number; // the same in the coin of its chain
  pct: number; // the result so far, on the whole order
  soldPct: number;
  reason: string;
  heldSec: number;
}

const KINDS = ["entry", "recover", "close"];
const TEXTS = { tradeId: 40, symbol: 40, reason: 80 };
const NUMBERS = ["entryUsd", "priceUsd", "sizeUsd", "size", "pct", "soldPct", "heldSec"] as const;

/** Null for anything that is not an order step. */
export function readStep(body: unknown): OrderStep | null {
  const step = (body ?? {}) as OrderStep;
  const right =
    KINDS.includes(step.kind) &&
    /^([a-z]+:)?\w{1,64}$/.test(String(step.mint)) &&
    Object.entries(TEXTS).every(([key, max]) => {
      const text = step[key as keyof typeof TEXTS];
      return typeof text === "string" && text.length <= max;
    }) &&
    NUMBERS.every((key) => Number.isFinite(step[key]));
  return right ? step : null;
}

export function orderNews(step: OrderStep, lang: AlertLang): TradeNews {
  return {
    key: step.tradeId,
    kind: ({ entry: "buy", recover: "part", close: "sell" } as const)[step.kind],
    who: "you",
    mint: step.mint,
    symbol: step.symbol,
    sizeUsd: step.sizeUsd,
    size: formatCoin(step.size, chainOf(step.mint).coin),
    entry: step.entryUsd,
    price: step.priceUsd,
    pct: step.pct,
    soldPct: step.soldPct,
    reason: lang === "th" ? toThai(step.reason) : step.reason,
    heldSec: step.heldSec,
  };
}
