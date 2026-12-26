import { chainOf, dexUrl } from "../lib/solpulse/chains.js";
import { formatCoin, formatPct, formatPrice } from "../lib/solpulse/format.js";
import { toThai } from "../lib/solpulse/messages.js";

/** One step of a manual paper order. The orders live in the browser, so its page reports them. */
export interface OrderStep {
  tradeId: string;
  kind: "entry" | "recover" | "close";
  mint: string;
  symbol: string;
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
const NUMBERS = ["priceUsd", "sizeUsd", "size", "pct", "soldPct", "heldSec"] as const;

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

export function heldFor(seconds: number): string {
  const hours = seconds / 3600;
  return hours < 1 ? `${Math.round(hours * 60)} นาที` : `${hours.toFixed(1)} ชม.`;
}

export function signedUsd(usd: number): string {
  return `${usd < 0 ? "-" : "+"}$${Math.abs(usd).toFixed(2)}`;
}

export function orderText(step: OrderStep): string {
  const { symbol, pct, sizeUsd } = step;
  const { coin, name } = chainOf(step.mint);
  const end = `\n${dexUrl(step.mint)}`;
  const tag = "(คุณสั่งเอง · เทรดจำลอง)";
  const price = `ราคา ${formatPrice(step.priceUsd)}`;
  if (step.kind === "entry")
    return `🟢 ซื้อ ${symbol} ${tag}\n${price} บน ${name}\nเงินจำลอง $${sizeUsd} (${formatCoin(step.size, coin)})${end}`;
  const result = `ผล ${formatPct(pct)} (${signedUsd((pct / 100) * sizeUsd)})`;
  if (step.kind === "recover")
    return `🟡 ขาย ${symbol} ${Math.round(step.soldPct)}% ${tag}\n${price}\n${result} รวมส่วนที่ยังถือ${end}`;
  return `${pct < 0 ? "🔴" : "💰"} ขาย ${symbol} ${tag}\n${price}\n${result}\nเหตุผล: ${toThai(step.reason)}\nถือ ${heldFor(step.heldSec)}${end}`;
}
