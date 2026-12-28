import type { RadarToken } from "./types";

export type RiskBadge = {
  key: string;
  label: string;
  tone: "warn" | "danger" | "info" | "boost";
};

export function liqMcapRatio(token: RadarToken): number | null {
  const mcap = token.marketCap ?? token.fdv;
  if (token.liquidityUsd == null || mcap == null || mcap <= 0) return null;
  return (token.liquidityUsd / mcap) * 100;
}

export function isThinLiquidity(token: RadarToken): boolean {
  const ratio = token.liqMcapRatio ?? liqMcapRatio(token);
  return (token.liquidityUsd ?? 0) < 50_000 || (ratio != null && ratio < 5);
}

export function passesSafetyFilter(token: RadarToken): boolean {
  return !isThinLiquidity(token);
}

export function isVeryNew(token: RadarToken, now = Date.now()): boolean {
  if (!token.pairCreatedAt) return false;
  return now - token.pairCreatedAt < 6 * 60 * 60 * 1000;
}

export function isSellDominant1h(token: RadarToken): boolean {
  return token.txns.h1.sells > token.txns.h1.buys;
}

export function isBuyDominant1h(token: RadarToken): boolean {
  return token.txns.h1.buys > token.txns.h1.sells;
}

export function isHeavyDump1h(token: RadarToken): boolean {
  return token.priceChange.h1 != null && token.priceChange.h1 <= -25;
}

export function buySellRatio(buys: number, sells: number): number | null {
  if (buys === 0 && sells === 0) return null;
  if (sells === 0) return buys > 0 ? Number.POSITIVE_INFINITY : null;
  return buys / sells;
}

export function riskBadges(token: RadarToken, now = Date.now()): RiskBadge[] {
  const badges: RiskBadge[] = [];
  if (isThinLiquidity(token)) {
    badges.push({ key: "thin", label: "สภาพคล่องบาง", tone: "warn" });
  }
  if (isVeryNew(token, now)) {
    badges.push({ key: "new", label: "เหรียญใหม่มาก", tone: "info" });
  }
  if (isSellDominant1h(token)) {
    badges.push({ key: "sell", label: "แรงขายนำ", tone: "danger" });
  }
  if (isHeavyDump1h(token)) {
    badges.push({ key: "dump", label: "ร่วงแรง", tone: "danger" });
  }
  if (token.boosted) {
    const amount =
      token.boostAmount != null && token.boostAmount > 0
        ? ` ${token.boostAmount.toLocaleString("en-US")}`
        : "";
    badges.push({ key: "boost", label: `มี Boost${amount}`, tone: "boost" });
  }
  return badges;
}
