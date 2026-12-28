// Spots unusual volume in the recorder's last five minutes of a coin: money coming in, or volume that
// looks made up. The paper trader does not use it, and nothing shows yet that it says where a price goes.
// The limits were set on 2026-12-28 by how often they ring, before looking at what prices did next.

const MIN_USD = 5_000; // in five minutes
const MIN_LIQUIDITY_USD = 50_000;
const IN = { times: 5, buyPct: 60, traders: 20, organicPct: 10 };
const PUMPED = { times: 3, tradesEach: 6, fewTraders: 10, organicPct: 2 };
const LOOP_TRADES_EACH = 20; // this many each is a machine trading with itself at any volume

/** The recorder's five-minute numbers of one coin. Null: not reported, which is not zero. */
export interface Flow {
  t: number;
  buyVolume: number | null;
  sellVolume: number | null;
  buyOrganicVolume: number | null;
  sellOrganicVolume: number | null;
  numBuys: number | null;
  numSells: number | null;
  numTraders: number | null;
  numNetBuyers: number | null;
  volume24h: number | null;
  liquidity: number | null;
}

export interface Surge {
  kind: "in" | "pumped";
  at: number; // when it was last seen, in seconds
  usd: number; // traded in five minutes
  times: number; // against the coin's usual five minutes of the last 24 hours
  buyPct: number;
  traders: number;
  trades: number;
}

export function surge(f: Flow): Surge | null {
  const { buyVolume: bought, sellVolume: sold, numTraders: traders, volume24h } = f;
  if (bought === null || sold === null || !traders || !volume24h) return null;
  const usd = bought + sold;
  if (usd < MIN_USD || (f.liquidity ?? 0) < MIN_LIQUIDITY_USD) return null;

  const trades = (f.numBuys ?? 0) + (f.numSells ?? 0);
  const times = usd / (volume24h / 288);
  const buyPct = (bought / usd) * 100;
  const reported = f.buyOrganicVolume !== null || f.sellOrganicVolume !== null;
  const organicPct = reported
    ? (((f.buyOrganicVolume ?? 0) + (f.sellOrganicVolume ?? 0)) / usd) * 100
    : null;
  const found = (kind: Surge["kind"]) => ({ kind, at: f.t, usd, times, buyPct, traders, trades });

  const each = trades / traders;
  const crowded = each >= PUMPED.tradesEach || traders < PUMPED.fewTraders;
  if (
    (organicPct ?? 0) < PUMPED.organicPct &&
    (each >= LOOP_TRADES_EACH || (times >= PUMPED.times && crowded))
  )
    return found("pumped");
  if (
    times >= IN.times &&
    buyPct >= IN.buyPct &&
    traders >= IN.traders &&
    (f.numNetBuyers ?? 0) > 0 &&
    organicPct !== null &&
    organicPct >= IN.organicPct
  )
    return found("in");
  return null;
}
