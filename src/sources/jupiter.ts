import { SOL_MINT, type JupiterQuoteResult } from "../types.js";
import { httpClient } from "./http.js";

const LAMPORTS_PER_SOL = 1_000_000_000;

interface RawJupiterQuote {
  inAmount?: string;
  outAmount?: string;
  priceImpactPct?: string | number;
  routePlan?: Array<{ swapInfo?: { label?: string } }>;
}

export class JupiterQuoteClient {
  constructor(
    private readonly quoteUrl: string,
    private readonly apiKey: string
  ) {}

  async quoteBuySolToToken(params: {
    outputMint: string;
    solAmount: number;
    tokenDecimals: number;
    fallbackPriceInQuote: number;
    liquidityUsd: number;
    slippageBps?: number;
  }): Promise<JupiterQuoteResult> {
    const inLamports = Math.max(1, Math.round(params.solAmount * LAMPORTS_PER_SOL));
    const slippageBps = params.slippageBps ?? 1000;

    const url = new URL(this.quoteUrl);
    url.searchParams.set("inputMint", SOL_MINT);
    url.searchParams.set("outputMint", params.outputMint);
    url.searchParams.set("amount", String(inLamports));
    url.searchParams.set("slippageBps", String(slippageBps));

    const headers: Record<string, string> = {};
    if (this.apiKey) headers["x-api-key"] = this.apiKey;

    const res = await httpClient.fetchJson<RawJupiterQuote>(url.toString(), {
      priority: "high",
      timeoutMs: 6000,
      retries: 1,
      headers,
    });

    if (res.ok && res.data.outAmount && Number(res.data.outAmount) > 0) {
      const outTokens = Number(res.data.outAmount) / 10 ** params.tokenDecimals;
      const impactPct = Math.abs(Number(res.data.priceImpactPct ?? 0)) * 100;
      const effectivePriceInQuote = outTokens > 0 ? params.solAmount / outTokens : params.fallbackPriceInQuote;
      const routeLabels = (res.data.routePlan ?? [])
        .map((r) => r.swapInfo?.label)
        .filter((x): x is string => Boolean(x));

      return {
        inAmount: String(inLamports),
        outAmount: String(res.data.outAmount),
        priceImpactPct: Number.isFinite(impactPct) ? impactPct : 0,
        routeLabels,
        isFallbackEstimate: false,
        effectivePriceInQuote,
      };
    }

    // Conservative fallback estimate when Jupiter free endpoint is unavailable or rate-limited
    const estTradeUsd = params.solAmount * 150;
    const estImpactPct = params.liquidityUsd > 0 ? Math.min(25, (estTradeUsd / params.liquidityUsd) * 200) : 5;
    const effectivePriceInQuote = params.fallbackPriceInQuote * (1 + estImpactPct / 100);
    const outTokens = effectivePriceInQuote > 0 ? params.solAmount / effectivePriceInQuote : 0;

    return {
      inAmount: String(inLamports),
      outAmount: String(Math.round(outTokens * 10 ** params.tokenDecimals)),
      priceImpactPct: Number(estImpactPct.toFixed(4)),
      routeLabels: ["FALLBACK_ESTIMATE"],
      isFallbackEstimate: true,
      effectivePriceInQuote,
    };
  }

  async quoteSellTokenToSol(params: {
    inputMint: string;
    tokenAmount: number;
    tokenDecimals: number;
    fallbackPriceInQuote: number;
    liquidityUsd: number;
    slippageBps?: number;
  }): Promise<JupiterQuoteResult> {
    const inRaw = Math.max(1, Math.round(params.tokenAmount * 10 ** params.tokenDecimals));
    const slippageBps = params.slippageBps ?? 1000;

    const url = new URL(this.quoteUrl);
    url.searchParams.set("inputMint", params.inputMint);
    url.searchParams.set("outputMint", SOL_MINT);
    url.searchParams.set("amount", String(inRaw));
    url.searchParams.set("slippageBps", String(slippageBps));

    const headers: Record<string, string> = {};
    if (this.apiKey) headers["x-api-key"] = this.apiKey;

    const res = await httpClient.fetchJson<RawJupiterQuote>(url.toString(), {
      priority: "high",
      timeoutMs: 6000,
      retries: 1,
      headers,
    });

    if (res.ok && res.data.outAmount && Number(res.data.outAmount) > 0) {
      const outSol = Number(res.data.outAmount) / LAMPORTS_PER_SOL;
      const impactPct = Math.abs(Number(res.data.priceImpactPct ?? 0)) * 100;
      const effectivePriceInQuote = params.tokenAmount > 0 ? outSol / params.tokenAmount : params.fallbackPriceInQuote;
      const routeLabels = (res.data.routePlan ?? [])
        .map((r) => r.swapInfo?.label)
        .filter((x): x is string => Boolean(x));

      return {
        inAmount: String(inRaw),
        outAmount: String(res.data.outAmount),
        priceImpactPct: Number.isFinite(impactPct) ? impactPct : 0,
        routeLabels,
        isFallbackEstimate: false,
        effectivePriceInQuote,
      };
    }

    // Conservative fallback: observed mid price minus estimated impact
    const estSolValue = params.tokenAmount * params.fallbackPriceInQuote;
    const estTradeUsd = estSolValue * 150;
    const estImpactPct = params.liquidityUsd > 0 ? Math.min(25, (estTradeUsd / params.liquidityUsd) * 200) : 3;
    const effectivePriceInQuote = params.fallbackPriceInQuote * Math.max(0.01, 1 - estImpactPct / 100);
    const outSol = params.tokenAmount * effectivePriceInQuote;

    return {
      inAmount: String(inRaw),
      outAmount: String(Math.round(outSol * LAMPORTS_PER_SOL)),
      priceImpactPct: Number(estImpactPct.toFixed(4)),
      routeLabels: ["FALLBACK_ESTIMATE"],
      isFallbackEstimate: true,
      effectivePriceInQuote,
    };
  }
}
