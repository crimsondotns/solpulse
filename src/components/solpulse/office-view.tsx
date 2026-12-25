import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePaper } from "@/lib/solpulse/use-paper";
import { Check, Minus } from "lucide-react";
import { fill, useI18n } from "@/lib/solpulse/i18n";
import type { Profile } from "@/swap/paper5m";
import * as rule from "@/swap/rule";
import { officeCss } from "./office-style";
import { formatPct, formatPrice, formatUsd } from "@/lib/solpulse/format";
import { CopyMintButton, PairSocials, TokenAvatar, TokenLinks } from "./primitives";

/** The cat office, showing what `pnpm paper` is doing. A cat works only when its job really is running. */
export function OfficeView() {
  const { t } = useI18n();
  const copy = t.scene;
  const { live, recording, reading, state } = usePaper();

  // The chart reader moves to the next coin every 10 seconds, and the wall shows that coin.
  const chart = live?.charts.length
    ? live.charts[Math.floor(live.now / 10) % live.charts.length]
    : undefined;
  const groups = live ? Object.values(live.stats) : [];
  const open = groups.reduce((sum, s) => sum + s.open, 0);
  const closed = groups.reduce((sum, s) => sum + s.closed, 0);
  const main = live?.stats.RULE;
  const left = live ? 300 - (live.now % 300) : 0;

  const staff = [
    {
      key: "scout",
      name: copy.scoutName,
      busy: recording,
      say: recording ? fill(copy.scoutBusy, { count: live?.coins ?? 0 }) : copy.scoutIdle,
    },
    {
      key: "analyst",
      name: copy.analystName,
      busy: reading && chart !== undefined,
      say: reading && chart ? fill(copy.analystBusy, { symbol: chart.symbol }) : copy.analystIdle,
    },
    {
      key: "clerk",
      name: copy.clerkName,
      busy: reading && open > 0,
      say: reading && open > 0 ? fill(copy.clerkBusy, { count: open }) : copy.clerkIdle,
    },
    {
      key: "judge",
      name: copy.judgeName,
      busy: reading && open > 0,
      say:
        open > 0
          ? fill(copy.judgeBusy, { count: open })
          : closed > 0
            ? fill(copy.judgeDone, { count: closed })
            : copy.judgeIdle,
    },
  ] as const;

  return (
    <div className="office space-y-8 px-4 py-6 md:px-8">
      <style>{officeCss}</style>
      <div className="max-w-prose">
        <h1 className="text-balance text-2xl font-medium">{t.office}</h1>
        <p className="mt-2 text-pretty text-base leading-6 text-mute">{state}</p>
      </div>

      <div className="@container space-y-4">
        <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_16rem]">
          <section className="flex h-[44rem] min-w-0 flex-col rounded-xl border border-line p-4 @3xl:h-[36rem]">
            {chart ? (
              <CoinHeader chart={chart} />
            ) : (
              <h2 className="text-base font-medium">{copy.board}</h2>
            )}
            {chart ? <Checks chart={chart} /> : null}
            <Wall chart={chart} />
          </section>
          <aside className="flex flex-col gap-4">
            <div className="rounded-xl border border-line p-4">
              <h2 className="text-sm text-mute">{copy.done}</h2>
              <p className="mt-1 tabular-nums">
                <span className="text-3xl font-medium">{main?.closed ?? 0}</span>{" "}
                <span className="text-sm text-mute">{copy.of}</span>
              </p>
              <p className="text-sm text-mute">{fill(copy.running, { count: main?.open ?? 0 })}</p>
              {live ? (
                <p className="mt-3 border-t border-line pt-3 text-sm text-mute tabular-nums">
                  {fill(copy.nextBar, {
                    time: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`,
                  })}
                </p>
              ) : null}
            </div>
            <div className="rounded-xl border border-line p-4">
              <h2 className="text-sm text-mute">{copy.near}</h2>
              {live?.near.length ? (
                <ul className="mt-2 space-y-2">
                  {live.near.map((row) => (
                    <li key={row.mint} className="flex items-center gap-3 text-sm">
                      <TokenAvatar symbol={row.symbol} mint={row.mint} />
                      <span className="min-w-0 flex-1 truncate">{row.symbol}</span>
                      <span className="tabular-nums text-mute">{formatPct(row.fallPct, 1)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-mute">{copy.nearNone}</p>
              )}
            </div>
          </aside>
        </div>
        <ul className="grid grid-cols-2 gap-4 @3xl:grid-cols-4">
          {staff.map((cat) => (
            <li
              key={cat.key}
              className={`${cat.busy ? "busy" : "idle"} flex min-w-0 flex-col items-center rounded-xl border border-line p-3 text-center`}
            >
              <span className="max-w-full truncate rounded-full bg-wash px-3 py-1 text-sm">
                {cat.say}
              </span>
              <Cat {...LOOKS[cat.key]} />
              <span className="text-sm text-mute">{cat.name}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** The coin on the wall: who it is, what it costs now, and where to look it up. */
function CoinHeader({ chart }: { chart: rule.Chart & { profile: Profile } }) {
  const { t, lang } = useI18n();
  const copy = t.scene;
  const p = chart.profile;
  const time = p.priceAt
    ? new Date(p.priceAt * 1000).toLocaleTimeString(lang === "th" ? "th-TH" : "en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <TokenAvatar symbol={chart.symbol} mint={chart.mint} />
        <div className="min-w-0">
          <h2 className="truncate text-base font-medium">
            {fill(copy.chartTitle, { symbol: chart.symbol })}
          </h2>
          {p.name ? <p className="truncate text-sm text-mute">{p.name}</p> : null}
        </div>
        <span className="flex items-center gap-1">
          <PairSocials socials={p.socials} />
          <CopyMintButton mint={chart.mint} />
          <TokenLinks mint={chart.mint} />
        </span>
        <p className="ml-auto text-right">
          <span className="block text-2xl font-medium tabular-nums">{formatPrice(p.price)}</span>
          <span className="block text-xs text-mute">{fill(copy.priceAt, { time })}</span>
        </p>
      </div>
      <p className="mt-1 text-sm text-mute tabular-nums">
        {fill(copy.facts, {
          mcap: formatUsd(p.mcap),
          liquidity: formatUsd(p.liquidity),
          holders: p.holders === null ? "—" : p.holders.toLocaleString("en-US"),
        })}
      </p>
    </div>
  );
}

/** What the rule looks at on this coin's last finished bar: the buy, or the sale once it holds it. */
function Checks({ chart }: { chart: rule.Chart }) {
  const { t } = useI18n();
  const copy = t.scene;
  const { entry } = chart;
  const whole = (value: number) => `${value.toFixed(0)}%`;
  const check = (ok: boolean, text: string) => (
    <li className={`flex items-center gap-1 ${ok ? "text-up" : "text-mute"}`}>
      {ok ? (
        <Check className="size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
      ) : (
        <Minus className="size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
      )}
      {text}
    </li>
  );
  const row = "flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums";
  return (
    <div className="mt-2 space-y-1 text-sm">
      <ul className={row}>
        <li className="font-medium">{copy.coinRow}</li>
        {chart.traded ? null : check(false, copy.noTrade)}
        {check(
          (chart.ageDays ?? 0) >= rule.MIN_AGE_DAYS,
          fill(copy.age, { days: chart.ageDays === null ? "–" : Math.floor(chart.ageDays) }),
        )}
        {check(
          (chart.liquidity ?? 0) >= rule.MIN_LIQUIDITY_USD,
          fill(copy.liquid, { usd: formatUsd(chart.liquidity) }),
        )}
        {check(
          chart.volume24h >= rule.MIN_VOLUME_USD,
          fill(copy.active, { usd: formatUsd(chart.volume24h) }),
        )}
        {check(
          chart.change3dPct !== null && chart.change3dPct >= rule.MIN_CHANGE_3D_PCT,
          fill(copy.kept, { pct: formatPct(chart.change3dPct, 0) }),
        )}
        {check(
          chart.emptyPct <= rule.MAX_EMPTY_PCT,
          fill(copy.quiet, { pct: whole(chart.emptyPct) }),
        )}
      </ul>
      {entry === null ? (
        <ul className={row}>
          <li className="font-medium">{copy.buyRow}</li>
          {check(
            chart.fallPct <= rule.FALL_PCT,
            fill(copy.fall, { pct: formatPct(chart.fallPct, 1) }),
          )}
          {check(
            chart.reboundPct >= rule.MIN_REBOUND_PCT,
            fill(copy.rebound, { pct: whole(chart.reboundPct) }),
          )}
          {check(chart.rsi7 < rule.BUY_RSI7, fill(copy.rsiLow, { rsi: chart.rsi7.toFixed(0) }))}
        </ul>
      ) : (
        <ul className={row}>
          <li className="font-medium">{copy.sellRow}</li>
          {check(
            chart.price >= entry * (1 + rule.SELL_MIN_PCT / 100),
            fill(copy.gain, { pct: formatPct((chart.price / entry - 1) * 100, 1) }),
          )}
          {check(
            chart.rsi14 >= rule.SELL_RSI14,
            fill(copy.rsiHigh, { rsi: chart.rsi14.toFixed(0) }),
          )}
          <li className="text-mute">{copy.sellElse}</li>
        </ul>
      )}
    </div>
  );
}

/** Price bars with the lines the rule waits for, and underneath the RSI it waits for. */
function Wall({ chart }: { chart: rule.Chart | undefined }) {
  const { t } = useI18n();
  const copy = t.scene;
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = ref.current!;
    const watch = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const { w, h } = size;
  const drawing: ReactNode[] = [];
  if (chart && chart.candles.length && w && h) {
    const k = chart.candles;
    const last = k[k.length - 1].c;
    const plot = w - 112;
    const step = plot / rule.CHART_BARS;
    const priceH = h * 0.68;
    const { entry } = chart;
    // A line far from the price would only squash the bars, so it shows up on the way there.
    const levels = [
      ...(entry === null
        ? chart.fallPct <= -5
          ? [{ value: chart.buyAt, name: copy.buyLine, color: "var(--color-up)", dash: "7 6" }]
          : []
        : [
            {
              value: entry * (1 + rule.SELL_MIN_PCT / 100),
              name: copy.sellLine,
              color: "var(--color-up)",
              dash: "7 6",
            },
            { value: entry, name: copy.boughtLine, color: "var(--color-warn)", dash: "7 6" },
            ...(last <= entry * 0.85
              ? [
                  {
                    value: entry * (1 + rule.STOP_PCT / 100),
                    name: copy.stopLine,
                    color: "var(--color-down)",
                    dash: "7 6",
                  },
                ]
              : []),
          ]),
      { value: last, name: copy.last, color: "var(--color-ink)", dash: "2 4" },
    ].sort((a, b) => b.value - a.value);
    const hi = Math.max(...k.map((c) => c.h), ...levels.map((l) => l.value));
    const lo = Math.min(...k.map((c) => c.l), ...levels.map((l) => l.value));
    const y = (v: number) => priceH - 6 - ((v - lo) / (hi - lo || 1)) * (priceH - 18);
    const ry = (v: number) => h - 4 - (v / 100) * (h - priceH - 10);
    k.forEach((c, i) => {
      const x = i * step + step / 2;
      const color = c.c >= c.o ? "var(--color-up)" : "var(--color-down)";
      drawing.push(
        <path key={`w${i}`} d={`M${x} ${y(c.h)}V${y(c.l)}`} stroke={color} strokeWidth="1.5" />,
        <rect
          key={`b${i}`}
          x={x - step * 0.34}
          y={y(Math.max(c.o, c.c))}
          width={step * 0.68}
          height={Math.max(1.5, Math.abs(y(c.o) - y(c.c)))}
          fill={color}
        />,
      );
    });
    // Labels are pushed apart so close lines stay readable: down from the top, then up from the floor.
    const rows = levels.map((level) => y(level.value));
    for (let i = 1; i < rows.length; i++) rows[i] = Math.max(rows[i], rows[i - 1] + 34);
    let floor = priceH - 16;
    for (let i = rows.length - 1; i >= 0; i--) {
      rows[i] = Math.min(rows[i], floor);
      floor = rows[i] - 34;
    }
    levels.forEach((level, i) =>
      drawing.push(
        <path
          key={`l${level.name}`}
          d={`M0 ${y(level.value)}H${plot}`}
          stroke={level.color}
          strokeWidth="1.5"
          strokeDasharray={level.dash}
        />,
        <text key={`t${level.name}`} x={plot + 8} y={rows[i]} fill={level.color} fontSize="12">
          {level.name}
          <tspan x={plot + 8} dy="16">
            ${level.value.toPrecision(4)}
          </tspan>
        </text>,
      ),
    );
    const line = chart.rsiLine.map((v, i) => `${i * step + step / 2},${ry(v)}`);
    const [length, level, act] =
      entry === null
        ? ([7, rule.BUY_RSI7, copy.rsiBuys] as const)
        : ([14, rule.SELL_RSI14, copy.rsiSells] as const);
    drawing.push(
      <path
        key="rsiLevel"
        d={`M0 ${ry(level)}H${plot}`}
        stroke="var(--color-warn)"
        strokeWidth="1"
        strokeDasharray="4 4"
      />,
      <polyline
        key="rsi"
        points={line.join(" ")}
        fill="none"
        stroke="var(--color-ink)"
        strokeWidth="1.5"
      />,
      <text key="rsiName" x={plot + 8} y={ry(level) - 2} fill="var(--color-warn)" fontSize="12">
        RSI {length}
        <tspan x={plot + 8} dy="16">
          {act}
        </tspan>
      </text>,
    );
  }

  return (
    <>
      <svg
        ref={ref}
        className="mt-2 block min-h-0 w-full flex-1"
        role="img"
        aria-label={chart ? fill(copy.chartTitle, { symbol: chart.symbol }) : copy.noChart}
        viewBox={`0 0 ${w || 1} ${h || 1}`}
      >
        {drawing.length ? (
          drawing
        ) : (
          <text
            x={(w || 1) / 2}
            y={(h || 1) / 2}
            textAnchor="middle"
            fill="var(--color-mute)"
            fontSize="14"
          >
            {copy.noChart}
          </text>
        )}
      </svg>
      <p className="text-xs text-mute">{copy.chartNote}</p>
    </>
  );
}

// The cats keep their own colours in both themes; the rest of the page follows the app's tokens.
const LOOKS = {
  scout: {
    fur: "#f4a259",
    belly: "#ffe3c2",
    hat: (
      <>
        <path d="M-34-42q34-34 68 0z" fill="#3f7d6a" />
        <rect x="-2" y="-44" width="52" height="8" rx="4" fill="#2f5f50" />
      </>
    ),
  },
  analyst: {
    fur: "#9aa5c4",
    belly: "#e4e8f5",
    hat: (
      <g fill="none" stroke="#2a2340" strokeWidth="4">
        <circle cx="-16" cy="-6" r="13" />
        <circle cx="16" cy="-6" r="13" />
        <path d="M-3-8q3-4 6 0" />
      </g>
    ),
  },
  clerk: {
    fur: "#f7ead7",
    belly: "#fffaf0",
    hat: (
      <>
        <path d="M-40-30h80l-10-12h-60z" fill="#3f9c78" />
        <circle cx="24" cy="-40" r="11" fill="#d9885a" />
      </>
    ),
  },
  judge: {
    fur: "#4a4460",
    belly: "#c9c3dc",
    hat: <path d="M-14 36l14 8 14-8v18l-14-8-14 8z" fill="#ff7b6b" />,
  },
};

function Cat({ fur, belly, hat }: { fur: string; belly: string; hat: ReactNode }) {
  return (
    <svg className="cat my-2 block h-28 w-full" viewBox="-115 -78 230 186" aria-hidden="true">
      <path
        className="tail"
        d="M40 62q56-4 40-58"
        fill="none"
        stroke={fur}
        strokeWidth="17"
        strokeLinecap="round"
      />
      <ellipse cy="54" rx="50" ry="46" fill={fur} />
      <ellipse cy="62" rx="28" ry="30" fill={belly} />
      <g className="head">
        <path d="M-46-14l-4-48 34 22zM46-14l4-48-34 22z" fill={fur} />
        <path d="M-41-28l-3-22 16 11zM41-28l3-22-16 11z" fill="#f2a0a8" />
        <ellipse cy="-6" rx="52" ry="42" fill={fur} />
        <ellipse cy="10" rx="24" ry="17" fill={belly} />
        <g className="eyes-open">
          <ellipse cx="-16" cy="-6" rx="6" ry="8" fill="#1b1430" />
          <ellipse cx="16" cy="-6" rx="6" ry="8" fill="#1b1430" />
          <circle cx="-14" cy="-9" r="2.4" fill="#fff" />
          <circle cx="18" cy="-9" r="2.4" fill="#fff" />
        </g>
        <g
          className="eyes-shut"
          fill="none"
          stroke="#1b1430"
          strokeWidth="3.5"
          strokeLinecap="round"
        >
          <path d="M-23-6q7 6 14 0M9-6q7 6 14 0" />
        </g>
        <path d="M-4 5h8l-4 5z" fill="#d9637a" />
        <path
          d="M0 10q-5 8-11 3M0 10q5 8 11 3"
          fill="none"
          stroke="#1b1430"
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        <circle cx="-32" cy="8" r="7" fill="#f2a0a8" opacity=".6" />
        <circle cx="32" cy="8" r="7" fill="#f2a0a8" opacity=".6" />
        {hat}
      </g>
      <g className="zz" fill="var(--color-mute)" fontSize="22">
        <text x="52" y="-40">
          z
        </text>
        <text x="68" y="-60" fontSize="28">
          z
        </text>
      </g>
      <rect x="-112" y="80" width="224" height="22" rx="7" fill="#8a5a44" />
      <rect x="-100" y="102" width="14" height="56" fill="#6e4534" />
      <rect x="86" y="102" width="14" height="56" fill="#6e4534" />
      <rect x="-44" y="68" width="88" height="13" rx="4" fill="#26315a" />
      <ellipse className="paw l" cx="-26" cy="72" rx="15" ry="11" fill={belly} />
      <ellipse className="paw r" cx="26" cy="72" rx="15" ry="11" fill={belly} />
      <g transform="translate(58 44)">
        <rect width="52" height="34" rx="4" fill="#26315a" />
        <rect className="glow" x="4" y="4" width="44" height="26" rx="2" />
        <rect x="22" y="34" width="8" height="4" fill="#26315a" />
      </g>
    </svg>
  );
}
