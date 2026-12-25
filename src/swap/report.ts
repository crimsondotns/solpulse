import type { Position, Snapshot } from "./store.js";

export interface Check {
  name: string;
  pass: boolean;
  value: string;
}

/** The criteria agreed before any real money. */
export function evaluate(positions: Position[], snapshots: Snapshot[], startUsd: number, now: number): Check[] {
  const closed = positions.filter((p) => p.closedAt !== null);
  // Open positions count too, so one unsold winner cannot carry the result.
  const pnl = positions
    .map((p) => (p.closedAt === null ? (Number(p.tokensRaw) / 10 ** p.decimals) * p.markPrice : p.proceedsUsd!) - p.costUsd)
    .sort((a, b) => b - a);
  const equity = snapshots.at(-1)?.equityUsd ?? startUsd;
  const withoutBest = equity - startUsd - pnl.slice(0, 2).filter((x) => x > 0).reduce((a, b) => a + b, 0);

  // Benchmark: hold SOL only on days the same filter says "up", paying 0.5% per switch.
  let bench = startUsd;
  let peak = startUsd;
  let drawdown = 0;
  snapshots.forEach((s, i) => {
    const prev = snapshots[i - 1];
    if (prev?.solUp) bench *= s.solClose / prev.solClose;
    if (s.solUp !== (prev?.solUp ?? 0)) bench *= 0.995;
    peak = Math.max(peak, s.equityUsd);
    drawdown = Math.max(drawdown, (1 - s.equityUsd / peak) * 100);
  });

  const first = snapshots[0]?.ts ?? now;
  const days = (now - first) / 86_400;
  // A normal cycle is under 20 minutes; anything longer, up to now, is downtime.
  const times = [...snapshots.map((s) => s.ts), now];
  const gaps = times.reduce((a, t, i) => a + Math.max(0, i ? t - times[i - 1] - 1200 : 0), 0);
  const uptime = snapshots.length > 1 ? (1 - gaps / Math.max(1, now - first)) * 100 : 0;
  const perLeg = positions.length ? positions.reduce((a, p) => a + p.legCostPct, 0) / positions.length : null;
  const sawDown = snapshots.some((s) => !s.solUp);

  return [
    { name: "Ran at least 90 days", pass: days >= 90, value: `${days.toFixed(1)} days` },
    { name: "At least 40 closed trades", pass: closed.length >= 40, value: `${closed.length}` },
    { name: "Saw a SOL downtrend", pass: sawDown, value: sawDown ? "yes" : "not yet" },
    { name: "Profit without the best 2 trades", pass: withoutBest > 0, value: `$${withoutBest.toFixed(2)}` },
    { name: "Beats SOL held only in uptrends", pass: equity > bench, value: `$${equity.toFixed(2)} vs $${bench.toFixed(2)}` },
    { name: "Drawdown under 25%", pass: drawdown < 25, value: `${drawdown.toFixed(1)}%` },
    { name: "Cost at most 1% per swap", pass: perLeg !== null && perLeg <= 1, value: perLeg === null ? "no trades" : `${perLeg.toFixed(2)}%` },
    { name: "Uptime at least 99%", pass: uptime >= 99, value: `${uptime.toFixed(1)}%` },
  ];
}
