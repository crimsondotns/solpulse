import { RefreshCw, TrendingUp } from "lucide-react";
import type { Surge } from "@/swap/surge";
import { formatCount, formatUsd } from "@/lib/solpulse/format";
import { fill, useI18n } from "@/lib/solpulse/i18n";

/** Beside a coin's name: volume is coming in, or looks made up. The tooltip gives the numbers. */
export function SurgeMark({ surge, className }: { surge?: Surge; className: string }) {
  const { t, lang } = useI18n();
  if (!surge) return null;
  const pumped = surge.kind === "pumped";
  const Icon = pumped ? RefreshCw : TrendingUp;
  const tip = fill(pumped ? t.surge.pumped : t.surge.in, {
    usd: formatUsd(surge.usd),
    times: surge.times.toFixed(surge.times < 10 ? 1 : 0),
    buy: surge.buyPct.toFixed(0),
    traders: formatCount(surge.traders),
    trades: formatCount(surge.trades),
    time: new Date(surge.at * 1000).toLocaleTimeString(lang === "th" ? "th-TH" : "en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    }),
  });
  return (
    <span
      role="img"
      aria-label={tip}
      data-tip={tip}
      className={`pointer-events-auto inline-flex shrink-0 ${pumped ? "text-warn" : "text-up"}`}
    >
      <Icon className={className} strokeWidth={2} aria-hidden />
    </span>
  );
}
