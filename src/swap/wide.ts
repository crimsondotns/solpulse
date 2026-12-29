// Every coin on the website, on all five chains, read with the rule of rule.ts at each bar. Memecoins
// that the main test does not follow are traded on paper too, in a file of their own: nothing here
// reaches the main test, its example portfolio or Telegram.
import fs from "node:fs";
import { CHAIN_IDS, splitCoin, type ChainId } from "../lib/solpulse/chains.js";
import { entryOf } from "../lib/solpulse/entry.js";
import type { BarSource, DexRow } from "../lib/solpulse/types.js";
import type { Kind } from "./memes.js";
import { stats, type PaperStore, type PaperTrader, type Trade } from "./paper5m.js";
import type { Reading } from "./rule.js";
import type { Candle } from "./strategy.js";

const READERS = 6;
const PAUSE_SEC = 1800; // after the chart feed has had enough of us
const MAX_FAILED = 0.2; // of the coins asked for

type Stats = ReturnType<typeof stats>;

export interface WideSnapshot {
  barAt: number; // end of the last bar that was read; 0 before the first
  listed: number; // coins on the website then
  read: number;
  noChart: number;
  failed: number;
  pausedUntil: number; // seconds; 0 when it is not paused
  /** By coin: conditions met, conditions there are, and 1 for a memecoin. */
  checks: Record<string, [passed: number, total: number, meme: 0 | 1]>;
  chains: {
    chain: ChainId;
    listed: number;
    read: number;
    buyable: number;
    rule: Stats;
    random: Stats;
  }[];
  rule: Stats;
  trades: Trade[]; // the rule's; the random ones are only in the numbers
}

interface Parts {
  list: () => Promise<DexRow[]>;
  bars: (source: BarSource) => Promise<Candle[]>;
  kind: (mint: string, symbol: string) => Kind;
  /** Coins of the main test. They are read here for the page, and never bought. */
  ours: () => Set<string>;
  trader: PaperTrader;
  store: PaperStore;
  /** Where the pools of held coins are kept: a coin that left the website still has to be sold. */
  heldFile: string;
  log?: (msg: string) => void;
  clock?: () => number;
}

interface Job {
  mint: string;
  symbol: string;
  source: BarSource | undefined;
  ageDays: number;
  liquidity: number;
  meme: boolean;
  buys: boolean;
}

export class WideScan {
  private readonly held: Map<string, BarSource>;
  private readonly clock: () => number;
  private readonly log: (msg: string) => void;
  private supply = new Map<string, number>();
  private last: Omit<WideSnapshot, "rule" | "trades" | "chains" | "pausedUntil"> = {
    barAt: 0,
    listed: 0,
    read: 0,
    noChart: 0,
    failed: 0,
    checks: {},
  };
  private perChain = new Map<ChainId, { listed: number; read: number; buyable: number }>();
  private rsi14 = new Map<string, number | null>();
  private pools = new Map<string, number | null>();
  private pausedUntil = 0;

  constructor(private readonly parts: Parts) {
    this.clock = parts.clock ?? (() => Math.floor(Date.now() / 1000));
    this.log = parts.log ?? console.log;
    this.held = new Map(readHeld(parts.heldFile));
  }

  /** Reads all coins on the bar that ended at `barEnd`, buys and sells. */
  async run(barEnd: number): Promise<void> {
    if (this.clock() < this.pausedUntil) return;
    const { trader, kind, ours } = this.parts;
    const rows = await this.parts.list();
    const main = ours();
    const open = new Set(this.openMints());
    const jobs = rows.map((row): Job => {
      const meme = kind(row.mint, row.symbol) === "meme";
      return {
        mint: row.mint,
        symbol: row.symbol,
        source: row.bars,
        ageDays: row.poolAgeDays,
        liquidity: row.liquidityUsd,
        meme,
        buys: meme && !main.has(row.mint),
      };
    });
    const listed = new Set(jobs.map((job) => job.mint));
    for (const [mint, source] of this.held)
      if (open.has(mint) && !listed.has(mint))
        jobs.push({ mint, symbol: "", source, ageDays: 0, liquidity: 0, meme: true, buys: false });
    this.pools = new Map(rows.map((r) => [r.mint, r.liquidityUsd]));
    this.supply = new Map(rows.map((r) => [r.mint, r.marketCapUsd / r.priceUsd]));

    const checks: WideSnapshot["checks"] = {};
    const perChain: typeof this.perChain = new Map(
      CHAIN_IDS.map((chain) => [chain, { listed: 0, read: 0, buyable: 0 }]),
    );
    for (const mint of listed) perChain.get(splitCoin(mint).chain)!.listed++;
    const buyable: Reading[] = [];
    const rsi14 = new Map<string, number | null>();
    let [read, noChart, failed, refused] = [0, 0, 0, false];

    const readAll = async (queue: Job[]) => {
      const reader = async () => {
        for (let job = queue.shift(); job && !refused; job = queue.shift()) {
          const { mint, symbol, source, ageDays, liquidity, meme, buys } = job;
          const onSite = listed.has(mint);
          if (!source) {
            if (onSite) noChart++;
            continue;
          }
          let bars: Candle[];
          try {
            bars = (await this.parts.bars(source)).filter((b) => b.t < barEnd);
          } catch (err) {
            if (onSite) failed++;
            if (/HTTP (403|429)/.test(String(err))) refused = true;
            continue;
          }
          const entry = entryOf({ mint, symbol, ageDays, liquidity, meme }, bars, barEnd);
          if (!entry) {
            if (onSite) noChart++;
            continue;
          }
          const { reading } = entry;
          rsi14.set(mint, reading.traded ? reading.rsi14 : null);
          if (!onSite) continue;
          read++;
          checks[mint] = [entry.passed, entry.total, meme ? 1 : 0];
          const count = perChain.get(splitCoin(mint).chain)!;
          count.read++;
          if (!buys) continue;
          if (reading.pool) count.buyable++;
          buyable.push({ ...reading, source: "site" });
        }
      };
      await Promise.all(Array.from({ length: READERS }, reader));
    };

    // What may be bought or has to be sold first: a price has to be asked for within minutes.
    const urgent = (job: Job) => job.buys || open.has(job.mint);
    await readAll(jobs.filter(urgent));
    this.rsi14 = rsi14;
    await trader.enter(buyable, barEnd, false);
    this.keepHeld(jobs);
    await trader.judge(barEnd, rsi14, this.pools);
    await readAll(jobs.filter((job) => !urgent(job)));
    for (const chain of CHAIN_IDS)
      await trader.compare(buyable, barEnd, (mint) => splitCoin(mint).chain === chain);
    this.keepHeld(jobs);

    this.last = { barAt: barEnd, listed: rows.length, read, noChart, failed, checks };
    this.perChain = perChain;
    if (refused || failed > rows.length * MAX_FAILED) {
      this.pausedUntil = this.clock() + PAUSE_SEC;
      this.log(`[wide] the chart feed refused, paused for ${PAUSE_SEC / 60} minutes`);
    }
    this.log(`[wide] read ${read} of ${rows.length} coins (${noChart} no chart, ${failed} failed)`);
  }

  /** Between bars: asks again for the sell prices that were not answered. */
  async again(): Promise<void> {
    if (this.last.barAt) await this.parts.trader.judge(this.last.barAt, this.rsi14, this.pools);
  }

  snapshot(): WideSnapshot {
    const trades = this.parts.store.trades();
    return {
      ...this.last,
      pausedUntil: this.clock() < this.pausedUntil ? this.pausedUntil : 0,
      chains: CHAIN_IDS.map((chain) => {
        const here = trades.filter((t) => splitCoin(t.mint).chain === chain);
        return {
          chain,
          ...(this.perChain.get(chain) ?? { listed: 0, read: 0, buyable: 0 }),
          rule: stats(here, "RULE"),
          random: stats(here, "RANDOM"),
        };
      }),
      rule: stats(trades, "RULE"),
      trades: trades.filter((t) => t.grp === "RULE"),
    };
  }

  /** Market cap at a trade's price, while the coin is on the website. */
  mcapAt(trade: Trade): number | null {
    const supply = this.supply.get(trade.mint) ?? 0;
    return supply > 0 ? supply * trade.price : null;
  }

  private openMints(): string[] {
    return this.parts.store
      .trades()
      .filter((t) => t.status === "open")
      .map((t) => t.mint);
  }

  private keepHeld(jobs: Job[]): void {
    const open = new Set(this.openMints());
    const before = JSON.stringify([...this.held]);
    for (const { mint, source } of jobs) if (source && open.has(mint)) this.held.set(mint, source);
    for (const mint of this.held.keys()) if (!open.has(mint)) this.held.delete(mint);
    const after = JSON.stringify([...this.held]);
    if (after !== before) fs.writeFileSync(this.parts.heldFile, after);
  }
}

function readHeld(file: string): [string, BarSource][] {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as [string, BarSource][];
  } catch {
    return []; // nothing held yet
  }
}
