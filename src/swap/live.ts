// Local live view of what the bot sees: DEX candles, the lines it trades on and each
// entry check. Read-only: no wallet, no transactions, nothing written to the bot's database.
import { createServer } from "node:http";
import { loadConfig } from "../config.js";
import { httpClient } from "../sources/http.js";
import { SolanaRpcClient } from "../sources/solana-rpc.js";
import { DEFAULT_SETTINGS } from "./bot.js";
import { rsi } from "./chart.js";
import { MEMECOINS } from "./coins.js";
import { LiveMarket, USDC } from "./market.js";
import { LIVE_PAGE } from "./live-page.js";
import { atr, ATR_MULT, BREAKOUT_BARS, H4, isBreakout, SOL_SMA_DAYS, solUptrend, trailingExit, type Candle } from "./strategy.js";

const PORT = Number(process.env.SWAP_LIVE_PORT || 8787);
const VIEW_BARS = 180;

const config = loadConfig();
const market = new LiveMarket(new SolanaRpcClient(config.solanaRpcUrl), config.jupiterQuoteUrl, config.jupiterApiKey);

/** Keeps the last good answer, so a rate limit shows old data with its age instead of nothing. */
const cache = new Map<string, { at: number; value: unknown }>();
async function cached<T>(key: string, ttlMs: number, load: () => Promise<T | null>): Promise<{ at: number; value: T } | null> {
  const hit = cache.get(key) as { at: number; value: T } | undefined;
  if (hit && Date.now() - hit.at < ttlMs) return hit;
  const value = await load().catch(() => null);
  if (value === null) return hit ?? null;
  const entry = { at: Date.now(), value };
  cache.set(key, entry);
  return entry;
}

/** 4h candles including the one still forming, oldest first. */
function candles(mint: string, pool: string) {
  return cached<Candle[]>(`candles:${mint}`, 45_000, async () => {
    const url = `https://api.geckoterminal.com/api/v2/networks/solana/pools/${pool}/ohlcv/hour?aggregate=4&limit=600&currency=usd&token=${mint}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return null;
    const body = (await res.json()) as { data?: { attributes?: { ohlcv_list?: number[][] } } };
    const list = body.data?.attributes?.ohlcv_list;
    if (!list?.length) return null;
    return list.map(([t, o, h, l, c, v]) => ({ t, o, h, l, c, v })).filter((k) => k.c > 0).sort((a, b) => a.t - b.t);
  });
}

/** SOL daily candles from Binance; the last one is still forming. */
function solDaily() {
  return cached("sol", 45_000, async () => {
    const res = await httpClient.fetchJson<Array<[number, string, string, string, string]>>(
      "https://data-api.binance.vision/api/v3/klines?symbol=SOLUSDT&interval=1d&limit=200"
    );
    return res.ok ? res.data.map((k) => ({ t: k[0] / 1000, c: Number(k[4]) })) : null;
  });
}

async function view(symbol: string) {
  const mint = MEMECOINS[symbol];
  const pool = (await market.pools(Object.values(MEMECOINS))).get(mint);
  if (!pool) return { error: "หาพูลของเหรียญนี้ไม่เจอ ลองใหม่อีกครั้ง" };
  const [data, sol] = [await candles(mint, pool.pool), await solDaily()];
  if (!data || !sol) return { error: "ดึงราคาไม่ได้ (อาจโดนจำกัดจำนวนครั้ง) จะลองใหม่เอง" };

  const now = Date.now() / 1000;
  const all = data.value;
  const closed = all.filter((k) => k.t + H4 <= now);
  const price = all[all.length - 1].c;
  const solDone = sol.value.filter((k) => k.t + 86_400 <= now);
  const upAt = (ts: number) => solUptrend(sol.value.filter((k) => k.t + 86_400 <= ts).map((k) => k.c));
  const level = (i: number) => (i < BREAKOUT_BARS ? null : Math.max(...all.slice(i - BREAKOUT_BARS, i).map((k) => k.h)));
  const ranges = atr(all);

  // What the rules would have done on the candles on screen, one position at a time.
  const from = Math.max(0, all.length - VIEW_BARS);
  const stops: (number | null)[] = all.map(() => null);
  const marks: { i: number; price: number; side: "buy" | "sell" }[] = [];
  for (let i = from; i < closed.length; i++) {
    const closeAt = closed[i].t + H4;
    if (!isBreakout(closed.slice(0, i + 1)) || !upAt(closeAt)) continue;
    const exit = trailingExit(closed, closed[i].c, closeAt);
    const end = exit ? closed.findIndex((k) => k.t + H4 === exit.at) : all.length - 1;
    marks.push({ i: i - from, price: closed[i].c, side: "buy" });
    let peak = closed[i].c;
    for (let j = i + 1; j <= end; j++) {
      if (j < closed.length) peak = Math.max(peak, closed[j].c);
      stops[j] = peak - ATR_MULT * ranges[j];
    }
    if (exit) marks.push({ i: end - from, price: closed[end].c, side: "sell" });
    i = end;
  }

  const breakout = level(closed.length);
  const size = (DEFAULT_SETTINGS.startUsd * DEFAULT_SETTINGS.positionPct) / 100;
  const safe = await cached(`auth:${mint}`, 3_600_000, () => market.authoritiesRevoked(mint));
  const decimals = await market.decimals(mint);
  const tokens = decimals === null ? null : await market.quote(USDC, mint, BigInt(size * 1_000_000));
  const back = tokens ? await market.quote(mint, USDC, tokens) : null;
  const cost = back ? (1 - Number(back) / 1_000_000 / size) * 100 : null;
  const sma = solDone.slice(-SOL_SMA_DAYS).reduce((a, k) => a + k.c, 0) / SOL_SMA_DAYS;
  const solClose = solDone[solDone.length - 1].c;

  return {
    symbol,
    price,
    at: data.at,
    checks: [
      { name: "SOL อยู่เหนือเส้นเฉลี่ย 50 วัน", ok: upAt(now), value: `ปิด ${solClose.toFixed(1)} / เส้น ${sma.toFixed(1)}` },
      {
        name: "แท่ง 4 ชม. ล่าสุดปิดเหนือจุดสูงสุด 20 วัน",
        ok: isBreakout(closed),
        value: breakout === null ? "ข้อมูลไม่พอ" : price > breakout ? "ราคาอยู่เหนือแนวแล้ว รอแท่งปิด" : `ขาดอีก ${((breakout / price - 1) * 100).toFixed(1)}%`,
      },
      { name: "สภาพคล่องอย่างน้อย $200,000", ok: pool.liquidityUsd >= DEFAULT_SETTINGS.minLiquidityUsd, value: `$${Math.round(pool.liquidityUsd).toLocaleString("en-US")}` },
      { name: "เสกเหรียญเพิ่ม/อายัดไม่ได้แล้ว", ok: safe?.value === true, value: safe?.value === true ? "ยืนยันแล้ว" : "ยืนยันไม่ได้" },
      { name: "ซื้อแล้วขายคืนเสียไม่เกิน 2%", ok: cost !== null && cost <= DEFAULT_SETTINGS.maxRoundTripPct, value: cost === null ? "ถามราคาไม่ได้" : `เสีย ${cost.toFixed(2)}% ($${size})` },
    ],
    info: `RSI ${rsi(closed.map((k) => k.c)).toFixed(0)} · ถ้าซื้อตอนนี้ จุดขายแรก ${(price - ATR_MULT * ranges[ranges.length - 1]).toPrecision(3)} (-${((ATR_MULT * ranges[ranges.length - 1]) / price * 100).toFixed(1)}%)`,
    candles: all.slice(from),
    level: all.slice(from).map((_, n) => level(from + n)),
    stops: stops.slice(from),
    marks,
  };
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const symbol = url.searchParams.get("s") ?? "";
  try {
    if (url.pathname === "/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(LIVE_PAGE.replace("__COINS__", JSON.stringify(Object.keys(MEMECOINS))));
    } else if (url.pathname === "/data" && Object.hasOwn(MEMECOINS, symbol)) {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(await view(symbol)));
    } else {
      res.writeHead(404).end();
    }
  } catch (err) {
    console.error("[swap:live]", err);
    res.writeHead(500).end();
  }
}).listen(PORT, "127.0.0.1", () => console.log(`[swap:live] http://127.0.0.1:${PORT}`));
