import { afterEach, describe, expect, it, vi } from "vitest";
import { coinId, dexUrl, splitCoin } from "../src/lib/solpulse/chains.js";
import { decodeScreener, mergeLists } from "../src/lib/solpulse/dexscreener.server.js";
import type { DexRow } from "../src/lib/solpulse/types.js";
import { httpClient } from "../src/sources/http.js";
import { MemeList } from "../src/swap/memes.js";
import { LiveQuoter } from "../src/swap/quoter.js";

afterEach(() => vi.restoreAllMocks());

describe("coin ids", () => {
  it("keeps a Solana mint as it is and gives other chains a prefix", () => {
    expect(coinId("solana", "AbC")).toBe("AbC");
    expect(coinId("bsc", "0xAbC")).toBe("bsc:0xabc");
    expect(splitCoin("AbC")).toEqual({ chain: "solana", address: "AbC" });
    expect(splitCoin("bsc:0xabc")).toEqual({ chain: "bsc", address: "0xabc" });
    expect(splitCoin("other:0xabc").chain).toBe("solana");
    expect(dexUrl("base:0xabc")).toBe("https://dexscreener.com/base/0xabc");
    expect(dexUrl("base:0xabc", "0xpool")).toBe("https://dexscreener.com/base/0xpool");
  });
});

describe("trending lists", () => {
  const bytes = (field: number, body: Buffer | string) => {
    const b = Buffer.from(body);
    const size = b.length < 128 ? [b.length] : [(b.length & 127) | 128, b.length >> 7];
    const key = (field << 3) | 2;
    return Buffer.concat([
      Buffer.from(key < 128 ? [key] : [(key & 127) | 128, key >> 7]),
      Buffer.from(size),
      b,
    ]);
  };
  const pair = (chain: string, address: string, symbol: string, price: string) =>
    bytes(
      2,
      Buffer.concat([
        bytes(6, chain),
        bytes(9, "0xpool"),
        bytes(10, Buffer.concat([bytes(1, address), bytes(2, symbol), bytes(3, symbol)])),
        bytes(13, bytes(1, price)),
      ]),
    );

  it("reads every pair, whatever the length of its price or the language of its symbol", () => {
    const list = Buffer.concat([
      pair("solana", "Mint1", "ONE", "1.5"),
      pair("bsc", "0xAA", "币安人生", "0.12345678"), // 10 characters once read as a nested message
      pair("dogechain", "0xBB", "NO", "1"),
    ]);
    expect(decodeScreener(bytes(1, list)).map((r) => [r.mint, r.symbol, r.priceUsd])).toEqual([
      ["Mint1", "ONE", 1.5],
      ["bsc:0xaa", "币安人生", 0.12345678],
    ]);
  });

  it("merges the lists without repeating a coin", () => {
    const row = (mint: string) => ({ mint }) as DexRow;
    const merged = mergeLists([
      { trend: "6h", rows: [row("a"), row("b")] },
      { trend: "5m", rows: [row("b"), row("c")] },
    ]);
    expect(merged.map((r) => `${r.mint} ${r.trend}`)).toEqual(["a 6h", "b 6h", "c 5m"]);
  });
});

describe("24h change limit", () => {
  it("leaves out coins up 1,000% or more", () => {
    const row = (mint: string, change24hPct: number | null) => ({ mint, change24hPct }) as DexRow;
    const rows = [
      row("a", 999.9),
      row("b", 1000),
      row("c", 1_022_199),
      row("d", null),
      row("e", -99),
    ];
    expect(mergeLists([{ trend: "6h", rows }]).map((r) => r.mint)).toEqual(["a", "d", "e"]);
  });
});

describe("memecoin list", () => {
  it("does not judge a coin it has no list for", () => {
    const list = new MemeList("/nowhere/coingecko.json");
    expect(list.ready).toBe(false);
    expect(list.kind("bsc:0xa", "CAT")).toBe("unknown");
    expect(list.kind("bsc:0xb", " USDC ")).toBe("other");
  });

  it("knows a launchpad's coins by their address", () => {
    const list = new MemeList("/nowhere/coingecko.json");
    expect(list.kind("FeR8VBqNRSUD5NtXAj2n3j1dAHkZHfyDktKuLXD4pump", "jellyjelly")).toBe("meme");
    expect(list.kind("bsc:0x00000000000000000000000000000000000a4444", "CAT")).toBe("meme");
    expect(list.kind("base:0x00000000000000000000000000000000000a4444", "CAT")).toBe("unknown");
  });
});

describe("EVM quotes", () => {
  const E18 = 10n ** 18n;
  const answer = (goplus: object | null, kyber: { out?: bigint; error?: string }) =>
    vi.spyOn(httpClient, "fetchJson").mockImplementation((async (url: string) => {
      if (url.includes("gopluslabs"))
        return { ok: true, data: { result: goplus && { "0xa": goplus } } };
      return kyber.out === undefined
        ? { ok: false, error: kyber.error }
        : {
            ok: true,
            data: { data: { routeSummary: { amountOut: kyber.out.toString(), gasUsd: "0.4" } } },
          };
    }) as never);
  const quoter = () => new LiveQuoter({ quote: async () => null });
  const fine = { is_honeypot: "0", cannot_buy: "0", cannot_sell_all: "0" };

  it("turns dollars into the chain's own decimals and back", async () => {
    const fetch = answer(fine, { out: 99n * E18 });
    expect(await quoter().buy("bsc:0xa", 100_000_000n)).toEqual({ out: 99n * E18, feeUsd: 0.5 });
    expect(fetch.mock.calls.at(-1)?.[0]).toContain(`amountIn=${100n * E18}`);
    expect((await quoter().sell("bsc:0xa", 5n))?.out).toBe(99_000_000n);
  });

  it("never buys a coin that cannot be sold, or one that could not be checked", async () => {
    answer({ ...fine, is_honeypot: "1" }, { out: 1n });
    expect((await quoter().buy("bsc:0xa", 1n))?.out).toBe(0n);
    answer(null, { out: 1n });
    expect(await quoter().buy("bsc:0xa", 1n)).toBeNull();
  });

  it("asks the safety check again when it is too busy, but not for a sale", async () => {
    const fetch = answer(fine, { out: 7n });
    const normal = fetch.getMockImplementation()!;
    let busy = 2;
    fetch.mockImplementation((async (url: string) =>
      url.includes("gopluslabs") && busy-- > 0
        ? { ok: true, data: { code: 4029, result: null } }
        : normal(url)) as never);
    const waited: number[] = [];
    const patient = () =>
      new LiveQuoter({ quote: async () => null }, async (ms) => waited.push(ms));
    expect((await patient().buy("bsc:0xa", 1n))?.out).toBe(7n);
    expect(waited).toEqual([10_000, 20_000]);
    busy = 9;
    expect(await patient().sell("bsc:0xa", 1n)).not.toBeNull();
    expect(waited).toHaveLength(2);
    expect(await patient().buy("bsc:0xa", 1n)).toBeNull();
  });

  it("tells no route apart from no answer", async () => {
    answer(fine, { error: 'HTTP 400: {"code":4008,"message":"route not found"}' });
    expect((await quoter().sell("base:0xa", 1n))?.out).toBe(0n);
    answer(fine, { error: "HTTP 429" });
    expect(await quoter().sell("base:0xa", 1n)).toBeNull();
  });
});
